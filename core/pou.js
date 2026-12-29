/**
 * Królestwo Leny v8.0 — Pełnokolorowe 3D Lobby „True Pou” (Brawl Stars Edition)
 * Krok 6 | Prawdziwe 3D w Three.js z obrotem 360°, Skin Showcase, Szafą z prawej i fallbackiem 2D
 */

import {
  loadPetState,
  savePetState,
  openDailyMysteryBox,
  loadUiState,
  waterGardenPlant,
  saveRoomDecorPos,
  ROOM_DECOR_IDS
} from './storage.js';
import {
  FOOD_CATALOG,
  MAGIC_TREATS,
  getMagicTreatById,
  getFoodEffectivePrice,
  applyLazyNeedsDecay,
  feedPet,
  finishPetBath,
  cleanOnePoop,
  togglePetSleep,
  tickActiveSleepBoost,
  recordBallBounce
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

const ROOM_ORDER = Object.freeze(['play', 'kitchen', 'bath', 'sleep']);
const DAY_CYCLE = Object.freeze(['sunset', 'day', 'night']);
const DAY_ICONS = Object.freeze({ sunset: '🌅', day: '☀️', night: '🌌' });
const GLASSES_ICONS = Object.freeze({ dichoptic: '👓', patch: '🩹', normal: '🤓' });

const TRICK_BTNS = Object.freeze([
  { id: 'spin', ico: '🌀', label: 'Obrót' },
  { id: 'flip', ico: '🤸', label: 'Fikołek' },
  { id: 'dance', ico: '💃', label: 'Taniec' },
  { id: 'wink_heart', ico: '😉', label: 'Serduszko' },
  { id: 'juggle', ico: '🤹', label: 'Żonglerka' }
]);

const DECOR_META = Object.freeze({
  decor_pillow: { ico: '🛋️', name: 'Poduszka', price: 0 },
  decor_poster: { ico: '🖼️', name: 'Plakat',   price: 40 },
  decor_bear:   { ico: '🧸', name: 'Miś',      price: 45 },
  decor_plant:  { ico: '🪴', name: 'Kwiatek',  price: 50 },
  decor_lamp:   { ico: '🏮', name: 'Lampka',   price: 55 },
  decor_shelf:  { ico: '📚', name: 'Półka',    price: 65 }
});

export const SHOP_CATEGORIES = Object.freeze([
  { id: 'hat', label: '👑 Głowa' }, { id: 'wings', label: '🧚 Skrzydła' },
  { id: 'hand', label: '🪄 Łapka' }, { id: 'aura', label: '✨ Aura' },
  { id: 'fur', label: '🌈 Futerko' }, { id: 'species', label: '🐾 Pupil' },
  { id: 'companion', label: '🐶 Przyjaciel' }, { id: 'wallpaper', label: '🎨 Podest' },
  { id: 'decor', label: '🛋️ Pokój' }, { id: 'house', label: '🏰 Pałac' },
  { id: 'garden', label: '🌸 Ogród' }
]);

export const SHOP_ITEMS = Object.freeze([
  { id: 'room_lavender', cat: 'wallpaper', val: 'lavender', name: 'Lawenda',     ico: '💜', price: 0,  reqLvl: 1 },
  { id: 'room_sakura',   cat: 'wallpaper', val: 'sakura',   name: 'Sakura',      ico: '🌸', price: 30, reqLvl: 2 },
  { id: 'room_sky',      cat: 'wallpaper', val: 'sky',      name: 'Błękit',      ico: '🩵', price: 35, reqLvl: 3 },
  { id: 'room_mint',     cat: 'wallpaper', val: 'mint',     name: 'Mięta',       ico: '💚', price: 40, reqLvl: 4 },
  { id: 'room_royal',    cat: 'wallpaper', val: 'royal',    name: 'Złoty Zamek', ico: '👑', price: 75, reqLvl: 8 },
  { id: 'species_cat',    cat: 'species',   val: 'cat',      name: 'Kotek',      ico: '🐱', price: 0,   reqLvl: 1 },
  { id: 'species_bunny',  cat: 'species',   val: 'bunny',    name: 'Króliczek',  ico: '🐰', price: 45,  reqLvl: 2 },
  { id: 'species_fox',    cat: 'species',   val: 'fox',      name: 'Lisek',      ico: '🦊', price: 90,  reqLvl: 5 },
  { id: 'species_dragon', cat: 'species',   val: 'dragon',   name: 'Smoczek',    ico: '🐲', price: 180, reqLvl: 12 },
  { id: 'fur_cream',      cat: 'fur',       val: 'cream',    name: 'Kremowe',    ico: '🤍', price: 0,   reqLvl: 1 },
  { id: 'fur_ginger',     cat: 'fur',       val: 'ginger',   name: 'Rude',       ico: '🧡', price: 25,  reqLvl: 2 },
  { id: 'fur_lavender',   cat: 'fur',       val: 'lavender', name: 'Lawendowe',  ico: '💜', price: 35,  reqLvl: 3 },
  { id: 'fur_sky',        cat: 'fur',       val: 'sky',      name: 'Błękitne',   ico: '🩵', price: 45,  reqLvl: 4 },
  { id: 'fur_mint',       cat: 'fur',       val: 'mint',     name: 'Miętowe',    ico: '💚', price: 55,  reqLvl: 6 },
  { id: 'fur_gold',       cat: 'fur',       val: 'gold',     name: 'Złociste',   ico: '💛', price: 160, reqLvl: 25 },
  { id: 'hat_sakura',     cat: 'hat',       val: 'hat_sakura',     name: 'Wianek',    ico: '🌸', price: 30,  reqLvl: 2 },
  { id: 'hat_bow',        cat: 'hat',       val: 'hat_bow',        name: 'Kokarda',   ico: '🎀', price: 40,  reqLvl: 4 },
  { id: 'hat_headphones', cat: 'hat',       val: 'hat_headphones', name: 'Słuchawki', ico: '🎧', price: 65,  reqLvl: 6 },
  { id: 'hat_wizard',     cat: 'hat',       val: 'hat_wizard',     name: 'Kapelusz',  ico: '🧙', price: 95,  reqLvl: 10 },
  { id: 'hat_tiara',      cat: 'hat',       val: 'hat_tiara',      name: 'Diadem',    ico: '👸', price: 140, reqLvl: 18 },
  { id: 'hat_crown',      cat: 'hat',       val: 'hat_crown',      name: 'Korona',    ico: '👑', price: 220, reqLvl: 30 },
  { id: 'wings_butterfly', cat: 'wings',    val: 'wings_butterfly', name: 'Motyl',    ico: '🦋', price: 85,  reqLvl: 9 },
  { id: 'wings_fairy',     cat: 'wings',    val: 'wings_fairy',     name: 'Wróżka',   ico: '🧚', price: 110, reqLvl: 15 },
  { id: 'wings_crystal',   cat: 'wings',    val: 'wings_crystal',   name: 'Kryształ', ico: '💎', price: 165, reqLvl: 22 },
  { id: 'wings_angel',     cat: 'wings',    val: 'wings_angel',     name: 'Anioł',    ico: '🪽', price: 210, reqLvl: 28 },
  { id: 'hand_balloon',   cat: 'hand',      val: 'hand_balloon',   name: 'Balonik',   ico: '🎈', price: 35,  reqLvl: 3 },
  { id: 'hand_lantern',   cat: 'hand',      val: 'hand_lantern',   name: 'Latarenka', ico: '🏮', price: 55,  reqLvl: 7 },
  { id: 'hand_wand',      cat: 'hand',      val: 'hand_wand',      name: 'Różdżka',   ico: '🪄', price: 90,  reqLvl: 11 },
  { id: 'hand_sword',     cat: 'hand',      val: 'hand_sword',     name: 'Mieczyk',   ico: '🗡️', price: 130, reqLvl: 16 },
  { id: 'aura_stars',     cat: 'aura',      val: 'aura_stars',     name: 'Gwiazdki',  ico: '✨', price: 75,  reqLvl: 8 },
  { id: 'aura_hearts',    cat: 'aura',      val: 'aura_hearts',    name: 'Serduszka', ico: '💖', price: 105, reqLvl: 14 },
  { id: 'aura_rainbow',   cat: 'aura',      val: 'aura_rainbow',   name: 'Tęcza',     ico: '🌈', price: 175, reqLvl: 24 },
  { id: 'aura_legend',    cat: 'aura',      val: 'aura_legend',    name: 'Legenda',   ico: '🌟', price: 260, reqLvl: 40 },
  { id: 'comp_butterfly', cat: 'companion', val: 'comp_butterfly', name: 'Motylek',   ico: '🦋', price: 60,  reqLvl: 7 },
  { id: 'comp_puppy',     cat: 'companion', val: 'comp_puppy',     name: 'Piesek',    ico: '🐶', price: 110, reqLvl: 10 },
  { id: 'comp_owl',       cat: 'companion', val: 'comp_owl',       name: 'Sówka',     ico: '🦉', price: 170, reqLvl: 20 },
  { id: 'comp_dragon',    cat: 'companion', val: 'comp_dragon',    name: 'Smoczek',   ico: '🐉', price: 240, reqLvl: 30 },
  { id: 'house_1',        cat: 'house',     val: 1,                name: 'Domek',     ico: '🏡', price: 0,   reqLvl: 1 },
  { id: 'house_2',        cat: 'house',     val: 2,                name: 'Willa',     ico: '🏘️', price: 95,  reqLvl: 8 },
  { id: 'house_3',        cat: 'house',     val: 3,                name: 'Zamek',     ico: '🏰', price: 190, reqLvl: 20 },
  { id: 'house_4',        cat: 'house',     val: 4,                name: 'Pałac',     ico: '👑', price: 320, reqLvl: 30 },
  { id: 'garden_flowers',   cat: 'garden',  val: 'garden_flowers',   name: 'Kwiaty',   ico: '🌷', price: 30,  reqLvl: 2 },
  { id: 'garden_lanterns',  cat: 'garden',  val: 'garden_lanterns',  name: 'Lampiony', ico: '🏮', price: 60,  reqLvl: 6 },
  { id: 'garden_mushrooms', cat: 'garden',  val: 'garden_mushrooms', name: 'Grzybki',  ico: '🍄', price: 75,  reqLvl: 9 },
  { id: 'garden_fountain',  cat: 'garden',  val: 'garden_fountain',  name: 'Fontanna', ico: '⛲', price: 120, reqLvl: 15 },
  { id: 'garden_gazebo',    cat: 'garden',  val: 'garden_gazebo',    name: 'Altanka',  ico: '⛩️', price: 145, reqLvl: 18 },
  { id: 'garden_rainbow',   cat: 'garden',  val: 'garden_rainbow',   name: 'Tęcza',    ico: '🌈', price: 185, reqLvl: 22 }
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

function needColor(val) { return val >= 65 ? '#58e096' : (val >= 40 ? '#f6ca5e' : '#ff7e70'); }
function getAgilityBadge(pet) {
  const p = Math.max(0, (pet?.weightKg || 4) - 4);
  return p === 0 ? { text: '⚡ Zwinny', chubby: false } : { text: `🎈 Pączuś ×${p}`, chubby: true };
}

function ensurePouStyles() {
  let style = document.getElementById('kl-pou-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-pou-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-tp-stage { position:relative; flex:1 1 0%; min-height:0; width:100%; max-width:1040px; margin:0 auto max(4px, env(safe-area-inset-bottom)); border-radius:22px; overflow:hidden; border:3px solid #161b30; background:#231d44; box-shadow:0 12px 32px rgba(4,7,20,.55); user-select:none; -webkit-user-select:none; box-sizing:border-box; }
    .kl-tp-cv { position:absolute; inset:0; display:block; width:100%; height:100%; touch-action:none; cursor:grab; transition:transform .22s ease; }
    .kl-tp-cv:active { cursor:grabbing; }
    .kl-tp-top { position:absolute; top:8px; left:8px; right:8px; display:flex; align-items:center; justify-content:space-between; gap:5px; pointer-events:none; z-index:4; }
    .kl-tp-gauges { display:flex; align-items:center; gap:5px; pointer-events:auto; }
    .kl-tp-ring-btn { appearance:none; border:none; background:transparent; padding:0; cursor:pointer; touch-action:manipulation; }
    .kl-tp-ring { width:38px; height:38px; border-radius:50%; display:flex; align-items:center; justify-content:center; padding:3px; box-sizing:border-box; box-shadow:0 4px 10px rgba(0,0,0,.42); }
    .kl-tp-ring-in { width:100%; height:100%; border-radius:50%; background:rgba(16,22,44,.92); display:flex; align-items:center; justify-content:center; font-size:1.08rem; }
    .kl-tp-right { display:flex; align-items:center; gap:5px; pointer-events:auto; flex-wrap:nowrap; }
    .kl-tp-chip { display:inline-flex; align-items:center; gap:3px; background:rgba(14,20,42,.86); border:2px solid #151b30; box-shadow:0 3px 0 #151b30; color:#ffe7a8; font-weight:900; font-size:0.78rem; padding:4px 9px; border-radius:999px; white-space:nowrap; }
    .kl-tp-chip.chub { color:#ffd2ec; border-color:#ff8cc8; }
    .kl-tp-ico-btn { appearance:none; width:36px; height:36px; border-radius:12px; background:linear-gradient(180deg,#2c3c72,#192347); border:2px solid #12172a; box-shadow:0 3px 0 #12172a; color:#fff; font-size:1.05rem; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:manipulation; flex-shrink:0; }
    .kl-tp-drop-float { position:absolute; top:52px; left:10px; z-index:4; appearance:none; border:2.5px solid #161b2e; background:linear-gradient(180deg,#ffce3a,#f28c18); color:#1a1004; font-weight:900; font-size:0.84rem; padding:6px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; box-shadow:0 4px 0 #8c4506; transform:skewX(-6deg); }
    .kl-tp-tricks { position:absolute; top:52px; right:10px; z-index:4; display:flex; gap:5px; }
    .kl-tp-trick-btn { appearance:none; width:36px; height:36px; border-radius:12px; border:2px solid #14192b; background:linear-gradient(180deg,#3b4f96,#222f61); box-shadow:0 3px 0 #14192b; color:#fff; font-size:1rem; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:manipulation; }
    .kl-tp-hint360 { position:absolute; top:54px; left:50%; transform:translateX(-50%); z-index:3; pointer-events:none; background:rgba(14,20,42,.58); color:#e8f0ff; font-size:0.72rem; font-weight:800; padding:3px 10px; border-radius:999px; border:1px solid rgba(255,255,255,.22); opacity:.85; transition:opacity .35s ease; }
    .kl-tp-arrow { position:absolute; top:48%; transform:translateY(-50%); z-index:4; appearance:none; width:36px; height:50px; border-radius:14px; border:2px solid #14192b; background:rgba(20,30,62,.68); box-shadow:0 3px 0 #14192b; color:#fff; font-size:1.15rem; font-weight:900; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:manipulation; }
    .kl-tp-arrow.l { left:8px; } .kl-tp-arrow.r { right:8px; }
    .kl-tp-tray { position:absolute; bottom:max(10px, env(safe-area-inset-bottom)); left:10px; right:10px; z-index:4; display:flex; align-items:flex-end; justify-content:space-between; gap:8px; pointer-events:none; }
    .kl-tp-tray-left { display:flex; align-items:center; gap:7px; pointer-events:auto; max-width:calc(100% - 148px); }
    .kl-tp-scroll { display:flex; align-items:center; gap:7px; overflow-x:auto; -webkit-overflow-scrolling:touch; padding:5px 7px; max-width:100%; border-radius:16px; background:rgba(12,18,38,.72); border:2px solid rgba(255,255,255,.22); pointer-events:auto; touch-action:pan-x; }
    .kl-tp-food { appearance:none; flex-shrink:0; width:50px; height:52px; border-radius:13px; border:2px solid #141a2e; background:linear-gradient(180deg,#253263,#161f42); box-shadow:0 3px 0 #101526; color:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:1px; cursor:pointer; touch-action:pan-x; padding:0; }
    .kl-tp-food.free { border-color:#5ef09b; }
    .kl-tp-food.magic { border-color:#ff9de2; background:linear-gradient(160deg,#6c2e82,#27225c); }
    .kl-tp-food:disabled { opacity:.42; }
    .kl-tp-food-ico { font-size:1.48rem; line-height:1.05; pointer-events:none; }
    .kl-tp-food-p { font-size:0.62rem; font-weight:900; color:#ffe39d; pointer-events:none; }
    .kl-tp-dock-btn { appearance:none; position:relative; pointer-events:auto; width:50px; height:50px; border-radius:14px; border:2.5px solid #14192b; background:linear-gradient(180deg,#354887,#1f2b57); box-shadow:0 4px 0 #14192b; color:#fff; font-size:1.45rem; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:manipulation; flex-shrink:0; }
    .kl-tp-dock-btn.gold { background:linear-gradient(180deg,#ffd84d,#e89617); color:#1a1004; }
    .kl-tp-dock-btn.gym { background:linear-gradient(180deg,#6df0a4,#27a367); color:#072415; }
    .kl-tp-dock-btn.water { background:linear-gradient(180deg,#6bd0ff,#237fd4); color:#fff; }
    .kl-tp-play-hero { appearance:none; pointer-events:auto; min-width:128px; height:54px; padding:0 18px; border-radius:15px; border:3px solid #15192b; background:linear-gradient(180deg,#ffe047 0%,#ffaa1d 58%,#eb7b09 100%); box-shadow:0 5px 0 #8a3f03, inset 0 3px 0 rgba(255,255,255,.55); color:#1b1002; font-weight:900; font-size:1.12rem; letter-spacing:0.5px; cursor:pointer; touch-action:manipulation; transform:skewX(-7deg); display:inline-flex; align-items:center; justify-content:center; gap:6px; flex-shrink:0; }
    .kl-tp-play-hero:active { transform:skewX(-7deg) translateY(3px); box-shadow:0 2px 0 #8a3f03; }
    .kl-tp-play-hero.locked { background:linear-gradient(180deg,#8b95b0,#59627a); box-shadow:0 5px 0 #2d3345; color:#fff; }
    .kl-tp-dock-badge { position:absolute; top:-6px; right:-6px; background:#ff4f87; color:#fff; border:2px solid #15192b; border-radius:999px; font-size:0.64rem; font-weight:900; padding:1px 5px; line-height:1.15; }

    .kl-tp-drawer { position:absolute; left:0; right:0; bottom:0; height:48%; min-height:180px; max-height:295px; z-index:8; background:linear-gradient(180deg,rgba(20,28,58,.96),rgba(11,16,36,.98)); border-top:3px solid #ffd559; border-radius:20px 20px 0 0; display:flex; flex-direction:column; padding:9px 11px max(12px, env(safe-area-inset-bottom)); box-sizing:border-box; }
    .kl-tp-drawer.hidden { display:none; }
    .kl-tp-dhead { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:7px; }
    .kl-tp-cats { display:flex; gap:6px; overflow-x:auto; -webkit-overflow-scrolling:touch; padding-bottom:4px; }
    .kl-tp-cat { appearance:none; flex-shrink:0; border:2px solid #13182b; background:#1c264d; color:#e4ecff; border-radius:10px; padding:5px 10px; font-size:0.78rem; font-weight:900; cursor:pointer; touch-action:manipulation; }
    .kl-tp-cat.active { background:linear-gradient(180deg,#ffd84d,#e89617); color:#1b1204; }
    .kl-tp-items { flex:1; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,82px),1fr)); gap:7px; padding-top:4px; align-content:start; }
    .kl-tp-item { appearance:none; background:#131b3b; border:2px solid rgba(255,255,255,.16); border-radius:13px; padding:7px 4px; color:#fff; display:flex; flex-direction:column; align-items:center; gap:2px; cursor:pointer; touch-action:manipulation; }
    .kl-tp-item.eq { border-color:#ffd95e; background:linear-gradient(160deg,#523e18,#1d264d); }
    .kl-tp-item:disabled { opacity:.42; cursor:not-allowed; }
    .kl-tp-name-inp { background:#0c1229; border:2px solid rgba(246,206,114,.5); border-radius:10px; color:#fff; padding:4px 8px; font-size:0.84rem; font-weight:800; width:112px; }

    @media (orientation: landscape) and (max-height: 560px) {
      .kl-tp-drawer { left:auto; right:0; top:0; bottom:0; width:min(47%, 390px); height:100%; min-height:0; max-height:none; border-top:none; border-left:3px solid #ffd559; border-radius:20px 0 0 20px; padding:8px 10px; }
      .kl-tp-stage.kl-tp-drawer-open.kl-tp-is2d .kl-tp-cv { transform:translateX(-20%); }
      .kl-tp-stage.kl-tp-drawer-open .kl-tp-top, .kl-tp-stage.kl-tp-drawer-open .kl-tp-tricks, .kl-tp-stage.kl-tp-drawer-open .kl-tp-arrow.r, .kl-tp-stage.kl-tp-drawer-open .kl-tp-hint360 { opacity:0; pointer-events:none; }
      .kl-tp-food { width:48px; height:48px; }
      .kl-tp-dock-btn { width:48px; height:48px; font-size:1.38rem; }
      .kl-tp-play-hero { height:50px; min-width:118px; font-size:1.05rem; }
    }
  `;
}

function isItemEquipped(pet, item) {
  if (item.cat === 'wallpaper') return pet.roomTheme === item.val;
  if (item.cat === 'species') return pet.species === item.val;
  if (item.cat === 'fur') return pet.furColor === item.val;
  if (item.cat === 'house') return pet.houseLevel === item.val;
  if (item.cat === 'garden') return (pet.equipped?.garden || []).includes(item.val);
  if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) return pet.equipped?.[item.cat] === item.val;
  return false;
}

function applyEquip(pet, item, allowToggleOff) {
  if (item.cat === 'wallpaper') { pet.roomTheme = item.val; return; }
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

function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  ensurePouStyles();

  let room = 'play';
  let drawerOpen = false;
  let shopCat = 'hat';
  let worldCtrl = null;
  let sleepInterval = null;
  let hintHidden = false;
  let cachedPet = applyLazyNeedsDecay(loadPetState());

  const refreshPet = () => { cachedPet = loadPetState(); return cachedPet; };
  const launchGym = () => {
    hapticTap();
    if (typeof callbacks.onStartGymWorkout === 'function') callbacks.onStartGymWorkout();
    else callbacks.onGoToGames?.();
  };

  function handleWaterPlant() {
    const res = waterGardenPlant();
    if (!res) return;
    if (res.bloomedSpecies) { hapticChest(); worldCtrl?.triggerPlantBloom(); }
    else { hapticPou(); worldCtrl?.triggerCelebration('clean', '💧'); }
    syncCloudQuiet(); callbacks.onStateChanged?.(); renderOverlays();
  }

  function updateTopOverlay() {
    const pet = refreshPet();
    const stageEl = container.querySelector('.kl-tp-stage');
    if (stageEl) {
      stageEl.classList.toggle('kl-tp-drawer-open', drawerOpen);
      stageEl.classList.toggle('kl-tp-is2d', !worldCtrl?.is3D?.());
    }
    worldCtrl?.setDrawerOpen(drawerOpen);

    const gHost = container.querySelector('#kl-tp-gauges');
    const emEl = container.querySelector('#kl-tp-emeralds');
    const wtChip = container.querySelector('#kl-tp-agility-chip');
    const modeBtn = container.querySelector('#kl-tp-mode-top');
    const dropBtn = container.querySelector('#kl-tp-drops-float');
    const trickBar = container.querySelector('#kl-tp-tricks');

    if (emEl) emEl.textContent = String(pet.emeralds);
    if (wtChip) { const ag = getAgilityBadge(pet); wtChip.textContent = ag.text; wtChip.classList.toggle('chub', ag.chubby); }
    if (modeBtn) modeBtn.textContent = GLASSES_ICONS[loadUiState().glassesMode || 'dichoptic'] || '👓';

    if (dropBtn) {
      const nDrops = pet.pendingDrops?.length || 0;
      dropBtn.style.display = nDrops > 0 ? 'inline-flex' : 'none';
      dropBtn.textContent = `🌟 DROP ×${nDrops}`;
    }

    if (trickBar) {
      const unlocked = pet.unlockedTricks || ['spin'];
      trickBar.innerHTML = TRICK_BTNS.filter((tr) => unlocked.includes(tr.id))
        .map((tr) => `<button type="button" class="kl-tp-trick-btn" data-trick="${tr.id}" title="${tr.label}">${tr.ico}</button>`).join('');
      trickBar.querySelectorAll('[data-trick]').forEach((b) => b.addEventListener('click', () => { hapticTap(); worldCtrl?.triggerTrick(b.dataset.trick); }));
    }

    if (!gHost) return;
    const gauges = [
      { r: 'kitchen', ico: '🍎', val: pet.hunger },
      { r: 'bath',    ico: (pet.poopCount || 0) > 0 ? '💩' : '🫧', val: pet.hygiene },
      { r: 'sleep',   ico: '⚡', val: Math.round(pet.energy) },
      { r: 'play',    ico: '💛', val: pet.mood }
    ];
    gHost.innerHTML = gauges.map((g) => `<button type="button" class="kl-tp-ring-btn" data-jump="${g.r}" aria-label="${g.r}"><div class="kl-tp-ring" style="background:conic-gradient(${needColor(g.val)} ${g.val * 3.6}deg, rgba(255,255,255,0.16) 0deg);"><div class="kl-tp-ring-in">${g.ico}</div></div></button>`).join('');
    gHost.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => { hapticTap(); room = b.dataset.jump; drawerOpen = false; renderOverlays(); }));
  }

  function renderDrawer() {
    const dr = container.querySelector('#kl-tp-drawer');
    if (!dr) return;
    dr.classList.toggle('hidden', !drawerOpen);
    if (!drawerOpen) { dr.innerHTML = ''; return; }

    const pet = refreshPet();
    let itemsHtml = '';
    if (shopCat === 'decor') {
      itemsHtml = ROOM_DECOR_IDS.map((id) => {
        const meta = DECOR_META[id] || { ico: '🛋️', name: 'Mebel', price: 50 };
        const owned = pet.roomDecors.unlocked.includes(id);
        const placedHere = pet.roomDecors.placed.some((p) => p.id === id && p.room === room);
        const poor = !owned && pet.emeralds < meta.price;
        const badge = owned ? (placedHere ? '✓ W pokoju' : `+ ${escapeHtml(meta.name)}`) : `💎${meta.price}`;
        return `<button type="button" class="kl-tp-item ${placedHere ? 'eq' : ''}" data-decor="${id}" ${poor ? 'disabled' : ''}><span style="font-size:1.55rem;line-height:1.05;">${meta.ico}</span><span style="font-size:0.68rem;font-weight:800;color:${placedHere ? '#ffe39d' : '#dbe5ff'};">${badge}</span></button>`;
      }).join('');
    } else {
      const items = SHOP_ITEMS.filter((it) => it.cat === shopCat);
      itemsHtml = items.map((it) => {
        const owned = it.price === 0 || pet.ownedItems.includes(it.id);
        const eq = isItemEquipped(pet, it);
        const locked = !owned && pet.level < it.reqLvl;
        const poor = !owned && !locked && pet.emeralds < it.price;
        const badge = owned ? (eq ? '✓' : escapeHtml(it.name)) : (locked ? `🔒${it.reqLvl}` : `💎${it.price}`);
        return `<button type="button" class="kl-tp-item ${eq ? 'eq' : ''}" data-item="${it.id}" ${(locked || poor) ? 'disabled' : ''}><span style="font-size:1.55rem;line-height:1.05;">${it.ico}</span><span style="font-size:0.69rem;font-weight:800;color:${eq ? '#ffe39d' : '#dbe5ff'};">${badge}</span></button>`;
      }).join('');
    }

    dr.innerHTML = `
      <div class="kl-tp-dhead">
        <div style="display:flex;align-items:center;gap:6px;">
          <input id="kl-tp-name" class="kl-tp-name-inp" type="text" maxlength="20" value="${escapeHtml(pet.petName)}" aria-label="Imię"/>
          <button type="button" class="kl-tp-cat" id="kl-tp-savename">✓</button>
        </div>
        <button type="button" class="kl-tp-ico-btn" id="kl-tp-dclose" style="width:32px;height:32px;font-size:0.95rem;">✕</button>
      </div>
      <div class="kl-tp-cats">${SHOP_CATEGORIES.map((c) => `<button type="button" class="kl-tp-cat ${shopCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div>
      <div class="kl-tp-items">${itemsHtml}</div>`;

    dr.querySelector('#kl-tp-dclose')?.addEventListener('click', () => { hapticTap(); drawerOpen = false; renderOverlays(); });
    dr.querySelector('#kl-tp-savename')?.addEventListener('click', () => {
      const v = String(dr.querySelector('#kl-tp-name')?.value || '').trim(); if (!v) return;
      hapticTap(); const p = loadPetState(); p.petName = v.slice(0, 20); savePetState(p, true); syncCloudQuiet(); updateTopOverlay();
    });
    dr.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { hapticTap(); shopCat = b.dataset.cat; renderDrawer(); }));

    dr.querySelectorAll('[data-decor]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.decor; const meta = DECOR_META[id]; if (!meta) return;
      const p = loadPetState();
      if (!p.roomDecors.unlocked.includes(id)) {
        if (p.emeralds < meta.price) return;
        hapticChest(); p.emeralds -= meta.price; p.roomDecors.unlocked.push(id); savePetState(p, true); saveRoomDecorPos(id, room, 24, 66);
      } else if (p.roomDecors.placed.some((x) => x.id === id && x.room === room)) {
        hapticTap(); p.roomDecors.placed = p.roomDecors.placed.filter((x) => !(x.id === id && x.room === room)); savePetState(p, true);
      } else { hapticTap(); saveRoomDecorPos(id, room, 24, 66); }
      syncCloudQuiet(); callbacks.onStateChanged?.(); updateTopOverlay(); renderDrawer();
    }));

    dr.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => {
      const it = SHOP_ITEMS.find((x) => x.id === b.dataset.item); if (!it) return;
      const p = loadPetState(); const owned = it.price === 0 || p.ownedItems.includes(it.id);
      if (owned) {
        hapticTap(); applyEquip(p, it, true); savePetState(p, true);
        worldCtrl?.triggerSkinShowcase(); syncCloudQuiet();
      } else if (p.level >= it.reqLvl && p.emeralds >= it.price) {
        hapticChest(); p.emeralds -= it.price; if (!p.ownedItems.includes(it.id)) p.ownedItems.push(it.id);
        applyEquip(p, it, false); savePetState(p, true);
        worldCtrl?.triggerSkinShowcase(); syncCloudQuiet(); callbacks.onStateChanged?.();
      }
      updateTopOverlay(); renderDrawer();
    }));
  }

  function renderTray() {
    const tray = container.querySelector('#kl-tp-tray');
    if (!tray) return;
    const pet = refreshPet();
    if (drawerOpen) { tray.innerHTML = ''; return; }
    const isPuffy = (pet.weightKg || 4) >= 5;
    const waterDrops = pet.gardenPlant?.waterDrops || 0;
    const gMode = loadUiState().glassesMode || 'dichoptic';
    const playHeroHtml = `<button type="button" class="kl-tp-play-hero ${gMode === 'normal' ? 'locked' : ''}" id="kl-tp-play-hero">${gMode === 'normal' ? '🔒' : '▶'} GRAJ</button>`;

    if (room === 'kitchen') {
      const magicHtml = MAGIC_TREATS.filter((mt) => (pet.magicTreats?.[mt.id] || 0) > 0).map((mt) => `<button type="button" class="kl-tp-food magic" data-fid="magic_${mt.id}" data-fico="${mt.badge}"><span class="kl-tp-food-ico">${mt.badge}</span><span class="kl-tp-food-p" style="color:#ffd2f5;">✨×${pet.magicTreats[mt.id]}</span></button>`).join('');
      const stdHtml = FOOD_CATALOG.map((f) => { const pr = getFoodEffectivePrice(f, pet); return `<button type="button" class="kl-tp-food ${pr === 0 ? 'free' : ''}" data-fid="${f.id}" data-fico="${f.ico}" ${pet.emeralds < pr ? 'disabled' : ''}><span class="kl-tp-food-ico">${f.ico}</span><span class="kl-tp-food-p">${pr === 0 ? '★' : `💎${pr}`}</span></button>`; }).join('');
      const gymQuick = isPuffy ? `<button type="button" class="kl-tp-dock-btn gym" id="kl-tp-gym-k" aria-label="Gimnastyka">🤸<span class="kl-tp-dock-badge">+⚡</span></button>` : '';
      tray.innerHTML = `<div class="kl-tp-tray-left"><div class="kl-tp-scroll" id="kl-tp-foodbar">${magicHtml}${stdHtml}</div>${gymQuick}</div>${playHeroHtml}`;
      tray.querySelector('#kl-tp-gym-k')?.addEventListener('click', launchGym);
      tray.querySelector('#kl-tp-play-hero')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });
      tray.querySelectorAll('[data-fid]').forEach((btn) => {
        let sx = 0; let sy = 0; let dragged = false; let down = false;
        btn.addEventListener('pointerdown', (e) => { down = true; dragged = false; sx = e.clientX; sy = e.clientY; });
        btn.addEventListener('pointermove', (e) => {
          if (!down || dragged) return;
          if (e.clientY - sy < -12 && Math.abs(e.clientY - sy) >= Math.abs(e.clientX - sx) * 0.7) {
            dragged = true; down = false; hapticTap();
            worldCtrl?.startFoodDrag(btn.dataset.fid, btn.dataset.fico, e.clientX, e.clientY);
          }
        });
        btn.addEventListener('pointerup', () => { down = false; }); btn.addEventListener('pointercancel', () => { down = false; });
        btn.addEventListener('click', () => {
          if (dragged) { dragged = false; return; }
          const res = feedPet(btn.dataset.fid);
          if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); worldCtrl?.feedAnimated(btn.dataset.fid, btn.dataset.fico, false, Boolean(res.overfed)); syncCloudQuiet(); updateTopOverlay(); renderTray(); }
        });
      });
      return;
    }

    if (room === 'bath') {
      tray.innerHTML = `<div class="kl-tp-tray-left"><button type="button" class="kl-tp-dock-btn" id="kl-tp-soap" aria-label="Namydl">🧽</button><button type="button" class="kl-tp-dock-btn gold" id="kl-tp-shower" aria-label="Prysznic">🚿</button></div>${playHeroHtml}`;
      tray.querySelector('#kl-tp-soap')?.addEventListener('click', () => { hapticPou(); worldCtrl?.addSoapQuick(); });
      tray.querySelector('#kl-tp-shower')?.addEventListener('click', () => { hapticTap(); worldCtrl?.startShower(); });
      tray.querySelector('#kl-tp-play-hero')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });
      return;
    }

    if (room === 'sleep') {
      tray.innerHTML = `<div class="kl-tp-tray-left"><button type="button" class="kl-tp-dock-btn ${pet.isSleeping ? 'gold' : ''}" id="kl-tp-lamp" aria-label="Lampka">${pet.isSleeping ? '☀️' : '🌙'}</button></div>${playHeroHtml}`;
      tray.querySelector('#kl-tp-lamp')?.addEventListener('click', () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderOverlays(); });
      tray.querySelector('#kl-tp-play-hero')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });
      return;
    }

    const dayIco = DAY_ICONS[pet.dayTimeTheme || 'sunset'] || '🌅';
    tray.innerHTML = `
      <div class="kl-tp-tray-left">
        <button type="button" class="kl-tp-dock-btn" id="kl-tp-day" aria-label="Pora dnia">${dayIco}</button>
        <button type="button" class="kl-tp-dock-btn" id="kl-tp-closet" aria-label="Szafa 3D">👗</button>
        ${waterDrops > 0 ? `<button type="button" class="kl-tp-dock-btn water" id="kl-tp-water" aria-label="Podlej roślinkę">💧<span class="kl-tp-dock-badge">${waterDrops}</span></button>` : ''}
        <button type="button" class="kl-tp-dock-btn gym" id="kl-tp-gym" aria-label="Gimnastyka">🤸${isPuffy ? '<span class="kl-tp-dock-badge">+⚡</span>' : ''}</button>
      </div>
      ${playHeroHtml}`;
    tray.querySelector('#kl-tp-day')?.addEventListener('click', () => { hapticTap(); const p = loadPetState(); p.dayTimeTheme = DAY_CYCLE[(DAY_CYCLE.indexOf(p.dayTimeTheme || 'sunset') + 1) % DAY_CYCLE.length]; savePetState(p, true); syncCloudQuiet(); renderTray(); });
    tray.querySelector('#kl-tp-closet')?.addEventListener('click', () => { hapticTap(); drawerOpen = true; renderOverlays(); });
    tray.querySelector('#kl-tp-water')?.addEventListener('click', handleWaterPlant);
    tray.querySelector('#kl-tp-gym')?.addEventListener('click', launchGym);
    tray.querySelector('#kl-tp-play-hero')?.addEventListener('click', () => { hapticTap(); callbacks.onGoToGames?.(); });
  }

  function renderOverlays() { updateTopOverlay(); renderTray(); renderDrawer(); }
  function shiftRoom(delta) { hapticTap(); room = ROOM_ORDER[(ROOM_ORDER.indexOf(room) + delta + ROOM_ORDER.length) % ROOM_ORDER.length]; drawerOpen = false; renderOverlays(); }

  container.innerHTML = `
    <div class="kl-tp-stage">
      <div id="kl-world-host" class="kl-tp-cv"></div>
      <div class="kl-tp-top">
        <div class="kl-tp-gauges" id="kl-tp-gauges"></div>
        <div class="kl-tp-right">
          <span class="kl-tp-chip" id="kl-tp-agility-chip">⚡ Zwinny</span>
          <span class="kl-tp-chip">💎 <span id="kl-tp-emeralds">0</span></span>
          <button type="button" class="kl-tp-ico-btn" id="kl-tp-mode-top" aria-label="Okulary">👓</button>
          <button type="button" class="kl-tp-ico-btn" id="kl-tp-closet-top" aria-label="Szafa">👗</button>
        </div>
      </div>
      <div class="kl-tp-hint360" id="kl-tp-hint360">↻ Obróć 360° palcem</div>
      <button type="button" class="kl-tp-drop-float" id="kl-tp-drops-float" style="display:none;">🌟 DROP</button>
      <div class="kl-tp-tricks" id="kl-tp-tricks"></div>
      <button type="button" class="kl-tp-arrow l" id="kl-tp-prev" aria-label="Poprzedni pokój">◀</button>
      <button type="button" class="kl-tp-arrow r" id="kl-tp-next" aria-label="Następny pokój">▶</button>
      <div class="kl-tp-tray" id="kl-tp-tray"></div>
      <div class="kl-tp-drawer hidden" id="kl-tp-drawer"></div>
    </div>`;

  const hostEl = container.querySelector('#kl-world-host');
  hostEl?.addEventListener('pointerdown', () => {
    if (hintHidden) return;
    hintHidden = true;
    const h = container.querySelector('#kl-tp-hint360');
    if (h) h.style.opacity = '0';
  });

  worldCtrl = mountWorld3D(hostEl, {
    getPetState: () => cachedPet,
    getRoom: () => room,
    onPetTap: () => {
      hapticPou(); const p = loadPetState();
      if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); renderOverlays(); return; }
      p.mood = Math.min(100, p.mood + 5); p.daily.petInteractionsToday = (p.daily.petInteractionsToday || 0) + 1;
      savePetState(p, true); syncCloudQuiet(); updateTopOverlay();
    },
    onPetPurr: () => { hapticPurr(); },
    onWakeByAction: () => { const p = loadPetState(); if (p.isSleeping) { p.isSleeping = false; savePetState(p, true); syncCloudQuiet(); renderOverlays(); } },
    onMysteryBoxTap: () => {
      const res = openDailyMysteryBox(); if (!res) return;
      hapticChest(); worldCtrl?.triggerBoxOpen(getMagicTreatById(res.treatId)?.badge || '🧁');
      syncCloudQuiet(); callbacks.onStateChanged?.(); renderOverlays();
    },
    onPoopTap: () => { const res = cleanOnePoop(); if (res.ok) { hapticPou(); syncCloudQuiet(); callbacks.onStateChanged?.(); renderOverlays(); } },
    onPlantTap: handleWaterPlant,
    onStarCatch: () => { const p = loadPetState(); p.emeralds += 3; savePetState(p, true); hapticChest(); syncCloudQuiet(); callbacks.onStateChanged?.(); updateTopOverlay(); },
    onDecorMoved: (id, rm, xPct, yPct) => { saveRoomDecorPos(id, rm, xPct, yPct); hapticTap(); syncCloudQuiet(); },
    onFoodDropped: (foodId) => { const res = feedPet(foodId); if (res.ok) { if (res.isMagic) hapticChest(); else hapticPou(); syncCloudQuiet(); updateTopOverlay(); renderTray(); } return res; },
    onBallBounce: () => { hapticPou(); recordBallBounce(); updateTopOverlay(); },
    onSoapAdd: () => { hapticPou(); },
    onBathClean: () => { hapticPou(); finishPetBath(); syncCloudQuiet(); renderOverlays(); },
    onLampToggle: () => { hapticTap(); togglePetSleep(); syncCloudQuiet(); renderOverlays(); }
  });

  container.querySelector('#kl-tp-drops-float')?.addEventListener('click', () => {
    hapticTap();
    openStarDropModal({ glassesMode: 'normal', onComplete: () => { callbacks.onStateChanged?.(); renderOverlays(); } });
  });
  container.querySelector('#kl-tp-prev')?.addEventListener('click', () => shiftRoom(-1));
  container.querySelector('#kl-tp-next')?.addEventListener('click', () => shiftRoom(1));
  container.querySelector('#kl-tp-closet-top')?.addEventListener('click', () => { hapticTap(); drawerOpen = !drawerOpen; renderOverlays(); });
  container.querySelector('#kl-tp-mode-top')?.addEventListener('click', () => { hapticTap(); openModeChoiceModal({ showCancel: true, onSelect: () => { callbacks.onStateChanged?.(); renderOverlays(); } }); });

  sleepInterval = window.setInterval(() => {
    if (document.hidden) return;
    if (cachedPet.isSleeping) { cachedPet = tickActiveSleepBoost(1); updateTopOverlay(); if (!cachedPet.isSleeping) renderOverlays(); }
  }, 1000);

  renderOverlays();

  return function destroy() {
    if (sleepInterval !== null) { window.clearInterval(sleepInterval); sleepInterval = null; }
    worldCtrl?.destroy();
    worldCtrl = null;
  };
}
