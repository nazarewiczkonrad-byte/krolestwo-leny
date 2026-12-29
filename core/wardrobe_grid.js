/**
 * Królestwo Leny v10.0 — Pełnoekranowa „SZATNIA SKINÓW” 1:1 jak ekran „BRAWLERS 4/41” (Screen 2)
 * Krok 4 | Płynące niebieskie tło, karty rzadkości 4px tusz, wstążka NOWE, paski KUP / ZAŁÓŻ / X/Y
 */

import { clamp, loadPetState, savePetState, saveRoomDecorPos, ROOM_DECOR_IDS } from './storage.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticCloset } from './haptics.js';
import { showFloatingBanner, staggerCards } from './ui_juice.js';

export const DECOR_META = Object.freeze({
  decor_pillow: { ico: '🛋️', name: 'Poduszka', price: 0,   reqLvl: 1, rarity: 'common',    desc: 'Mięciutka poduszka do drzemki.' },
  decor_poster: { ico: '🖼️', name: 'Plakat',   price: 160, reqLvl: 1, rarity: 'common',    desc: 'Błyszczący plakat Królestwa.' },
  decor_bear:   { ico: '🧸', name: 'Miś',      price: 220, reqLvl: 1, rarity: 'rare',      desc: 'Kliknij misia po przytulasa!' },
  decor_plant:  { ico: '🪴', name: 'Kwiatek',  price: 250, reqLvl: 1, rarity: 'rare',      desc: 'Zielona ozdoba każdego pokoju.' },
  decor_lamp:   { ico: '🏮', name: 'Lampka',   price: 320, reqLvl: 1, rarity: 'epic',      desc: 'Kliknij, żeby zmienić kolor światła!' },
  decor_shelf:  { ico: '📚', name: 'Półka',    price: 420, reqLvl: 1, rarity: 'epic',      desc: 'Kliknij, by otworzyć Kolekcję Kart!' }
});

export const SHOP_CATEGORIES = Object.freeze([
  { id: 'hat',       svg: 'crown',   ico: '👑', name: 'Głowa',      label: '👑 Głowa',      bg: 'sc-rar-legendary' },
  { id: 'wings',     svg: 'star',    ico: '🧚', name: 'Skrzydła',   label: '🧚 Skrzydła',   bg: 'sc-rar-epic' },
  { id: 'hand',      svg: 'potion',  ico: '🪄', name: 'Łapka',      label: '🪄 Łapka',      bg: 'sc-rar-rare' },
  { id: 'aura',      svg: 'drop',    ico: '✨', name: 'Aura',       label: '✨ Aura',       bg: 'sc-rar-mythic' },
  { id: 'fur',       svg: 'sun',     ico: '🌈', name: 'Futerko',    label: '🌈 Futerko',    bg: 'sc-rar-legendary' },
  { id: 'species',   svg: 'heart',   ico: '🐾', name: 'Pupil',      label: '🐾 Pupil',      bg: 'sc-rar-epic' },
  { id: 'companion', svg: 'friends', ico: '🐶', name: 'Przyjaciel', label: '🐶 Przyjaciel', bg: 'sc-rar-common' },
  { id: 'wallpaper', svg: 'ticket',  ico: '🎨', name: 'Arena',      label: '🎨 Arena',      bg: 'sc-rar-rare' },
  { id: 'decor',     svg: 'home',    ico: '🛋️', name: 'Pokój',      label: '🛋️ Pokój',      bg: 'sc-rar-common' },
  { id: 'house',     svg: 'shield',  ico: '🏰', name: 'Zamek',      label: '🏰 Zamek',      bg: 'sc-rar-epic' },
  { id: 'garden',    svg: 'water',   ico: '🌸', name: 'Ogród',      label: '🌸 Ogród',      bg: 'sc-rar-common' }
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

const RARITY_FILTERS = Object.freeze([
  { id: 'all', label: 'Wszystkie' }, { id: 'common', label: 'Zwykłe' },
  { id: 'rare', label: 'Rzadkie' }, { id: 'epic', label: 'Epickie' },
  { id: 'legendary', label: 'Legend.' }
]);

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

export function isItemEquipped(pet, item) {
  if (item.cat === 'wallpaper') return pet.roomTheme === item.val;
  if (item.cat === 'species') return pet.species === item.val;
  if (item.cat === 'fur') return pet.furColor === item.val;
  if (item.cat === 'house') return pet.houseLevel === item.val;
  if (item.cat === 'garden') return (pet.equipped?.garden || []).includes(item.val);
  return ['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat) && pet.equipped?.[item.cat] === item.val;
}

export function applyEquip(pet, item, allowOff = true) {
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

export function countCatOwned(pet, catId) {
  if (catId === 'decor') return { own: pet.roomDecors?.unlocked?.length || 1, tot: ROOM_DECOR_IDS.length };
  const list = SHOP_ITEMS.filter((x) => x.cat === catId);
  return { own: list.filter((it) => it.price === 0 || pet.ownedItems.includes(it.id)).length, tot: list.length };
}

export function countAllOwned(pet) {
  const shopOwn = SHOP_ITEMS.filter((it) => it.price === 0 || pet.ownedItems.includes(it.id)).length;
  const decorOwn = pet.roomDecors?.unlocked?.length || 1;
  return { own: shopOwn + decorOwn, tot: SHOP_ITEMS.length + ROOM_DECOR_IDS.length };
}

function ensureWardrobeGridStyles() {
  if (document.getElementById('kl-wg-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-wg-styles';
  s.textContent = `
    .sc-wg-ov { position:fixed; inset:0; z-index:10035; display:flex; flex-direction:column; color:#fff; background-color:#0753e0; background-image:var(--sc-pattern), radial-gradient(circle at 50% 24%,#2ca0ff 0%,#0d63f5 52%,#0738a8 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; overflow:hidden; box-sizing:border-box; }
    .sc-wg-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:linear-gradient(180deg,#102561,#0a1740); border-bottom:4px solid #090d1f; box-shadow:0 4px 0 rgba(9,13,31,.45); }
    .sc-wg-navbtn { appearance:none; width:44px; height:40px; border-radius:10px; border:3px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 4px 0 #090d1f,inset 0 2.5px 0 rgba(255,255,255,.32); display:flex; align-items:center; justify-content:center; cursor:pointer; transform:skewX(-7deg); flex-shrink:0; }
    .sc-wg-navbtn > svg { transform:skewX(7deg); }
    .sc-wg-navbtn:active { transform:skewX(-7deg) translateY(2px); box-shadow:0 1px 0 #090d1f; }
    .sc-wg-title { font-family:var(--sc-font,system-ui); font-size:1.18rem; font-weight:900; text-transform:uppercase; letter-spacing:0.6px; color:#fff; text-shadow:-2px -2px 0 #090d1f,2px -2px 0 #090d1f,-2px 2px 0 #090d1f,2px 2px 0 #090d1f,0 3.5px 0 #090d1f; white-space:nowrap; }
    .sc-wg-title span { color:#ffe84d; }
    .sc-wg-gem { display:inline-flex; align-items:center; gap:5px; height:36px; padding:0 11px; border-radius:9px; border:3px solid #090d1f; background:#0c1433; box-shadow:0 3px 0 #090d1f; font-family:var(--sc-font,system-ui); font-size:0.88rem; color:#ffe866; transform:skewX(-7deg); white-space:nowrap; }
    .sc-wg-gem > span { transform:skewX(7deg); display:inline-flex; align-items:center; gap:4px; }
    .sc-wg-subbar { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px max(12px,env(safe-area-inset-right)) 4px max(12px,env(safe-area-inset-left)); flex-wrap:wrap; }
    .sc-wg-filters { display:flex; gap:6px; flex-wrap:wrap; }
    .sc-wg-flt { appearance:none; border:2.5px solid #090d1f; border-radius:8px; padding:4px 10px; background:#12245c; color:#dce8ff; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:900; text-transform:uppercase; cursor:pointer; box-shadow:0 3px 0 #090d1f; transform:skewX(-7deg); }
    .sc-wg-flt.active { background:linear-gradient(180deg,#fff05c,#f59e0b); color:#090d1f; }
    .sc-wg-namebar { display:flex; gap:6px; align-items:center; }
    .sc-wg-inp { background:#0c1433; border:3px solid #ffe047; border-radius:9px; color:#fff; padding:5px 10px; font-family:var(--sc-font,system-ui); font-size:0.84rem; width:132px; }
    .sc-wg-body { flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:8px max(14px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); }
    .sc-wg-catgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(136px,1fr)); gap:12px; max-width:980px; margin:0 auto; }
    .sc-wg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(146px,1fr)); gap:12px; max-width:980px; margin:0 auto; }
    /* Karta stylu BRAWLERS 4/41 (Screen 2!) */
    .sc-bcard { appearance:none; position:relative; padding:0; border:4px solid #090d1f; border-radius:10px; background:#0f172a; box-shadow:0 6px 0 #090d1f; overflow:hidden; cursor:pointer; display:flex; flex-direction:column; color:#fff; text-align:left; transition:transform .08s ease; }
    .sc-bcard:active { transform:translateY(3px); box-shadow:0 2px 0 #090d1f; }
    .sc-bcard.eq { border-color:#ffe84d; box-shadow:0 0 0 2px #090d1f, 0 6px 0 #090d1f, 0 0 18px rgba(255,232,77,.65); }
    .sc-bcard-top { height:22px; background:#1b0b2e; border-bottom:3px solid #090d1f; display:flex; align-items:center; justify-content:space-between; padding:0 6px; font-family:var(--sc-font,system-ui); font-size:0.62rem; font-weight:900; color:#ffe866; text-transform:uppercase; }
    .sc-bcard-art { position:relative; height:86px; display:flex; flex-direction:column; align-items:center; justify-content:center; overflow:hidden; }
    .sc-bcard-art::after { content:''; position:absolute; top:0; left:0; right:0; height:32%; background:rgba(255,255,255,.22); pointer-events:none; }
    .sc-bcard-ico { font-size:2.9rem; line-height:1; filter:drop-shadow(0 4px 0 rgba(9,13,31,.55)); z-index:1; }
    .sc-bcard-name { position:absolute; bottom:3px; left:5px; right:5px; z-index:2; font-family:var(--sc-font,system-ui); font-size:0.74rem; text-transform:uppercase; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:-1.5px -1.5px 0 #090d1f,1.5px -1.5px 0 #090d1f,-1.5px 1.5px 0 #090d1f,1.5px 1.5px 0 #090d1f,0 2px 0 #090d1f; }
    .sc-bcard-foot { position:relative; height:30px; background:#230c3b; border-top:3px solid #090d1f; display:flex; align-items:center; justify-content:center; overflow:hidden; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:900; text-transform:uppercase; color:#fff; }
    .sc-bcard-foot.green { background:linear-gradient(180deg,#5df25a,#159e33); text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-foot.blue  { background:linear-gradient(180deg,#38bdf8,#0284c7); text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-foot.lock  { background:#1e293b; color:#94a3b8; }
    .sc-bcard-pfill { position:absolute; left:0; top:0; bottom:0; background:linear-gradient(90deg,#c026d3,#ec4899); }
    .sc-bcard-ptxt { position:relative; z-index:1; display:inline-flex; align-items:center; gap:3px; text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-new { position:absolute; top:25px; right:-18px; z-index:3; width:68px; text-align:center; background:#ffe84d; color:#090d1f; border-top:2px solid #090d1f; border-bottom:2px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.56rem; font-weight:900; transform:rotate(38deg); box-shadow:0 2px 0 rgba(9,13,31,.4); }
    @media (max-height: 440px) { .sc-wg-catgrid { grid-template-columns:repeat(auto-fill,minmax(116px,1fr)); gap:9px; } .sc-wg-grid { grid-template-columns:repeat(auto-fill,minmax(124px,1fr)); gap:9px; } .sc-bcard-art { height:70px; } .sc-bcard-ico { font-size:2.35rem; } }
  `;
  document.head.appendChild(s);
}

export function openWardrobeGrid({ room = 'play', onChanged = null, onOpenShowcase = null, onClose = null } = {}) {
  ensureWardrobeGridStyles();
  pauseAllThreeViewports();

  let activeCat = null;
  let rarityFilter = 'all';
  let mutated = false;

  const overlay = document.createElement('div');
  overlay.className = 'sc-wg-ov';
  document.body.appendChild(overlay);

  const finishClose = () => {
    overlay.remove();
    resumeAllThreeViewports();
    onClose?.({ mutated });
  };

  function handleDecorClick(id) {
    const m = DECOR_META[id]; if (!m) return;
    const p = loadPetState();
    const owned = p.roomDecors.unlocked.includes(id);
    if (!owned) {
      if (p.emeralds < m.price) return;
      hapticChest(); p.emeralds -= m.price; p.roomDecors.unlocked.push(id);
      savePetState(p, true); saveRoomDecorPos(id, room, 24, 66); mutated = true;
      showFloatingBanner(`Kupiono: ${m.name}!`, { icon: m.ico });
    } else if (p.roomDecors.placed.some((x) => x.id === id && x.room === room)) {
      hapticTap(); p.roomDecors.placed = p.roomDecors.placed.filter((x) => !(x.id === id && x.room === room));
      savePetState(p, true); mutated = true;
    } else {
      hapticCloset(); saveRoomDecorPos(id, room, 24, 66); mutated = true;
    }
    if (isCloudConfigured()) syncPetState().catch(() => {});
    onChanged?.(); render();
  }

  function handleItemClick(it) {
    if (typeof onOpenShowcase === 'function') {
      overlay.remove();
      onOpenShowcase(it, {
        returnToGrid: () => openWardrobeGrid({ room, onChanged, onOpenShowcase, onClose }),
        onChanged: () => { mutated = true; onChanged?.(); }
      });
      return;
    }
    const p = loadPetState();
    const owned = it.price === 0 || p.ownedItems.includes(it.id);
    if (owned) {
      hapticCloset(); applyEquip(p, it, true); savePetState(p, true); mutated = true;
      showFloatingBanner(`${isItemEquipped(p, it) ? 'Założono' : 'Zdjęto'}: ${it.name}!`, { icon: it.ico });
    } else if (p.level >= it.reqLvl && p.emeralds >= it.price) {
      hapticChest(); p.emeralds -= it.price; if (!p.ownedItems.includes(it.id)) p.ownedItems.push(it.id);
      applyEquip(p, it, false); savePetState(p, true); mutated = true;
      showFloatingBanner(`Nowy skarb: ${it.name}!`, { icon: it.ico });
    } else return;
    if (isCloudConfigured()) syncPetState().catch(() => {});
    onChanged?.(); render();
  }

  function render() {
    const pet = loadPetState();
    const total = countAllOwned(pet);
    const catMeta = activeCat ? SHOP_CATEGORIES.find((c) => c.id === activeCat) : null;
    const headCount = catMeta ? countCatOwned(pet, catMeta.id) : total;

    let subbarHtml = ''; let bodyHtml = '';
    if (!activeCat) {
      subbarHtml = `
        <div class="sc-wg-subbar">
          <div class="sc-wg-namebar">
            <input id="sc-wg-name" class="sc-wg-inp" maxlength="20" value="${escapeHtml(pet.petName)}" aria-label="Imię pupila"/>
            <button type="button" id="sc-wg-savename" class="sc-wg-flt active">✓ Zapisz imię</button>
          </div>
          <span style="font-family:var(--sc-font,system-ui);font-size:0.74rem;color:#e6f2ff;text-shadow:0 1.5px 0 #090d1f;">WYBIERZ KATEGORIĘ</span>
        </div>`;
      bodyHtml = `<div class="sc-wg-catgrid">${SHOP_CATEGORIES.map((c) => {
        const cnt = countCatOwned(pet, c.id);
        const pct = Math.round(clamp((cnt.own / Math.max(1, cnt.tot)) * 100, 0, 100, 0));
        const hasNew = c.id === 'decor'
          ? ROOM_DECOR_IDS.some((id) => !pet.roomDecors.unlocked.includes(id) && pet.emeralds >= DECOR_META[id].price)
          : SHOP_ITEMS.some((it) => it.cat === c.id && it.price > 0 && !pet.ownedItems.includes(it.id) && pet.level >= it.reqLvl && pet.emeralds >= it.price);
        return `
          <button type="button" class="sc-bcard" data-wg-cat="${c.id}">
            <div class="sc-bcard-top"><span>${cnt.own}/${cnt.tot}</span><span>${c.name.toUpperCase()}</span></div>
            <div class="sc-bcard-art ${c.bg}">
              ${hasNew ? '<span class="sc-bcard-new">NOWE</span>' : ''}
              <span style="position:relative;z-index:1;filter:drop-shadow(0 4px 0 rgba(9,13,31,.5));">${brawlIcon(c.svg, 50)}</span>
            </div>
            <div class="sc-bcard-foot">
              <div class="sc-bcard-pfill" style="width:${pct}%;"></div>
              <span class="sc-bcard-ptxt">${cnt.own === cnt.tot ? '★ KOMPLET!' : `OTWÓRZ (${cnt.own}/${cnt.tot})`}</span>
            </div>
          </button>`;
      }).join('')}</div>`;
    } else {
      subbarHtml = activeCat === 'decor' ? '' : `
        <div class="sc-wg-subbar">
          <div class="sc-wg-filters">${RARITY_FILTERS.map((f) => `<button type="button" class="sc-wg-flt ${rarityFilter === f.id ? 'active' : ''}" data-wg-flt="${f.id}">${f.label}</button>`).join('')}</div>
        </div>`;

      if (activeCat === 'decor') {
        bodyHtml = `<div class="sc-wg-grid">${ROOM_DECOR_IDS.map((id) => {
          const m = DECOR_META[id]; const owned = pet.roomDecors.unlocked.includes(id);
          const placed = pet.roomDecors.placed.some((p) => p.id === id && p.room === room);
          const canBuy = !owned && pet.emeralds >= m.price;
          const pct = Math.min(100, Math.round((pet.emeralds / Math.max(1, m.price)) * 100));
          const footHtml = placed ? `<div class="sc-bcard-foot blue">✓ W POKOJU</div>`
            : (owned ? `<div class="sc-bcard-foot green">POSTAW!</div>`
              : (canBuy ? `<div class="sc-bcard-foot green"><span class="sc-bcard-ptxt">${brawlIcon('gem', 14)} KUP ${m.price}</span></div>`
                : `<div class="sc-bcard-foot"><div class="sc-bcard-pfill" style="width:${pct}%;"></div><span class="sc-bcard-ptxt">${pet.emeralds}/${m.price}</span></div>`));
          return `<button type="button" class="sc-bcard ${placed ? 'eq' : ''}" data-wg-decor="${id}">
            <div class="sc-bcard-top"><span>${owned ? '✓' : 'MEBEL'}</span><span>${m.rarity.toUpperCase()}</span></div>
            <div class="sc-bcard-art sc-rar-${m.rarity}">${canBuy ? '<span class="sc-bcard-new">NOWE</span>' : ''}<span class="sc-bcard-ico">${m.ico}</span><span class="sc-bcard-name">${escapeHtml(m.name)}</span></div>
            ${footHtml}</button>`;
        }).join('')}</div>`;
      } else {
        const items = SHOP_ITEMS.filter((it) => it.cat === activeCat && (rarityFilter === 'all' || it.rarity === rarityFilter));
        bodyHtml = items.length ? `<div class="sc-wg-grid">${items.map((it) => {
          const owned = it.price === 0 || pet.ownedItems.includes(it.id); const eq = isItemEquipped(pet, it);
          const locked = !owned && pet.level < it.reqLvl; const canBuy = !owned && !locked && pet.emeralds >= it.price;
          const pct = Math.min(100, Math.round((pet.emeralds / Math.max(1, it.price)) * 100));
          const footHtml = eq ? `<div class="sc-bcard-foot blue">✓ ZAŁOŻONE</div>`
            : (owned ? `<div class="sc-bcard-foot green">ZAŁÓŻ!</div>`
              : (locked ? `<div class="sc-bcard-foot lock"><span class="sc-bcard-ptxt">${brawlIcon('lock', 13)} POZ. ${it.reqLvl}</span></div>`
                : (canBuy ? `<div class="sc-bcard-foot green"><span class="sc-bcard-ptxt">${brawlIcon('gem', 14)} KUP ${it.price}</span></div>`
                  : `<div class="sc-bcard-foot"><div class="sc-bcard-pfill" style="width:${pct}%;"></div><span class="sc-bcard-ptxt">${pet.emeralds}/${it.price}</span></div>`)));
          return `<button type="button" class="sc-bcard ${eq ? 'eq' : ''}" data-wg-item="${it.id}">
            <div class="sc-bcard-top"><span>POZ. ${it.reqLvl}</span><span>${it.rarity === 'legendary' ? '★ LEGEND' : it.rarity.toUpperCase()}</span></div>
            <div class="sc-bcard-art sc-rar-${it.rarity}">${canBuy ? '<span class="sc-bcard-new">NOWE</span>' : ''}<span class="sc-bcard-ico">${it.ico}</span><span class="sc-bcard-name">${escapeHtml(it.name)}</span></div>
            ${footHtml}</button>`;
        }).join('')}</div>` : `<div style="text-align:center;padding:30px;font-family:var(--sc-font,system-ui);font-size:1rem;">Brak przedmiotów w tym filtrze!</div>`;
      }
    }

    overlay.innerHTML = `
      <div class="sc-wg-top">
        <button type="button" class="sc-wg-navbtn" id="sc-wg-back" aria-label="Wstecz">${brawlIcon('back', 22)}</button>
        <div class="sc-wg-title">${catMeta ? escapeHtml(catMeta.name.toUpperCase()) : 'SZATNIA'} <span>${headCount.own}/${headCount.tot}</span></div>
        <div style="display:flex;align-items:center;gap:7px;">
          <div class="sc-wg-gem"><span>${brawlIcon('gem', 17)} ${pet.emeralds}</span></div>
          <button type="button" class="sc-wg-navbtn" id="sc-wg-home" aria-label="Wróć do Lobby">${brawlIcon('home', 22)}</button>
        </div>
      </div>
      ${subbarHtml}
      <div class="sc-wg-body">${bodyHtml}</div>`;

    overlay.querySelector('#sc-wg-back')?.addEventListener('click', () => {
      hapticTap();
      if (activeCat) { activeCat = null; rarityFilter = 'all'; render(); }
      else finishClose();
    });
    overlay.querySelector('#sc-wg-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#sc-wg-savename')?.addEventListener('click', () => {
      const v = String(overlay.querySelector('#sc-wg-name')?.value || '').trim(); if (!v) return;
      hapticTap(); const p = loadPetState(); p.petName = v.slice(0, 20); savePetState(p, true); mutated = true;
      if (isCloudConfigured()) syncPetState().catch(() => {});
      showFloatingBanner(`Nowe imię: ${p.petName}!`, { icon: '🐾' }); onChanged?.();
    });
    overlay.querySelectorAll('[data-wg-cat]').forEach((b) => b.addEventListener('click', () => { hapticTap(); activeCat = b.dataset.wgCat; rarityFilter = 'all'; render(); }));
    overlay.querySelectorAll('[data-wg-flt]').forEach((b) => b.addEventListener('click', () => { hapticTap(); rarityFilter = b.dataset.wgFlt; render(); }));
    overlay.querySelectorAll('[data-wg-decor]').forEach((b) => b.addEventListener('click', () => handleDecorClick(b.dataset.wgDecor)));
    overlay.querySelectorAll('[data-wg-item]').forEach((b) => b.addEventListener('click', () => {
      const it = SHOP_ITEMS.find((x) => x.id === b.dataset.wgItem);
      if (it) handleItemClick(it);
    }));
    staggerCards(overlay, '.sc-bcard');
  }

  render();
}
