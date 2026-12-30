/**
 * Królestwo Leny v12.2 — Pełnoekranowa Kolekcja „BOHATEROWIE & POMOCNICY” 1:1 jak „BRAWLERS”
 * Podział: 🧑 Bohaterowie (Lena, Tata, Mama...) | 🐾 Pomocnicy (Piorun, Mruczek...) | 🏰 Pokój & Arena
 */

import { clamp, loadPetState, savePetState, saveRoomDecorPos, ROOM_DECOR_IDS } from './storage.js';
import { getUpgradeCostForPower } from './economy.js';
import {
  HEROES_CATALOG, HELPERS_CATALOG, RARITY_INFO, getCharState, countGroupOwned
} from './roster.js';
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
  { id: 'wallpaper', svg: 'ticket',  ico: '🎨', name: 'Arena',  label: '🎨 Arena',  bg: 'sc-rar-rare' },
  { id: 'decor',     svg: 'home',    ico: '🛋️', name: 'Pokój',  label: '🛋️ Pokój',  bg: 'sc-rar-common' },
  { id: 'house',     svg: 'shield',  ico: '🏰', name: 'Zamek',  label: '🏰 Zamek',  bg: 'sc-rar-epic' },
  { id: 'garden',    svg: 'water',   ico: '🌸', name: 'Ogród',  label: '🌸 Ogród',  bg: 'sc-rar-common' }
]);

export const SHOP_ITEMS = Object.freeze([
  { id: 'room_lavender', cat: 'wallpaper', val: 'lavender', name: 'Lawenda', ico: '💜', price: 0, reqLvl: 1, rarity: 'common' },
  { id: 'room_sakura', cat: 'wallpaper', val: 'sakura', name: 'Sakura', ico: '🌸', price: 140, reqLvl: 2, rarity: 'common' },
  { id: 'room_sky', cat: 'wallpaper', val: 'sky', name: 'Błękit', ico: '🩵', price: 190, reqLvl: 4, rarity: 'rare' },
  { id: 'room_mint', cat: 'wallpaper', val: 'mint', name: 'Mięta', ico: '💚', price: 240, reqLvl: 6, rarity: 'rare' },
  { id: 'room_royal', cat: 'wallpaper', val: 'royal', name: 'Złoto', ico: '👑', price: 540, reqLvl: 10, rarity: 'epic' },
  { id: 'hat_crown', cat: 'hat', val: 'hat_crown', name: 'Korona', ico: '👑', price: 1650, reqLvl: 30, rarity: 'legendary' },
  { id: 'aura_legend', cat: 'aura', val: 'aura_legend', name: 'Legenda', ico: '🌟', price: 2400, reqLvl: 40, rarity: 'legendary' },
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

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

export function isItemEquipped(pet, item) {
  if (item.cat === 'wallpaper') return pet.roomTheme === item.val;
  if (item.cat === 'house') return pet.houseLevel === item.val;
  if (item.cat === 'garden') return (pet.equipped?.garden || []).includes(item.val);
  return ['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat) && pet.equipped?.[item.cat] === item.val;
}

export function applyEquip(pet, item, allowOff = true) {
  if (item.cat === 'wallpaper') { pet.roomTheme = item.val; return; }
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
  const h = countGroupOwned(pet, 'heroes');
  const p = countGroupOwned(pet, 'helpers');
  return { own: h.own + p.own, tot: h.tot + p.tot };
}

function ensureWardrobeGridStyles() {
  if (document.getElementById('kl-wg-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-wg-styles';
  s.textContent = `
    .sc-wg-ov { position:fixed; inset:0; z-index:10035; display:flex; flex-direction:column; color:#fff; background-color:#0753e0; background-image:var(--sc-pattern), radial-gradient(circle at 50% 24%,#2ca0ff 0%,#0d63f5 52%,#0738a8 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; overflow:hidden; box-sizing:border-box; }
    .sc-wg-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:linear-gradient(180deg,#102561,#0a1740); border-bottom:4px solid #090d1f; box-shadow:0 4px 0 rgba(9,13,31,.45); }
    .sc-wg-navbtn { appearance:none; width:44px; height:38px; border-radius:10px; border:3px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 3.5px 0 #090d1f,inset 0 2px 0 rgba(255,255,255,.32); display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .sc-wg-navbtn:active { transform:translateY(2px); box-shadow:0 1px 0 #090d1f; }
    .sc-wg-title { font-family:var(--sc-font,system-ui); font-size:1.12rem; text-transform:uppercase; letter-spacing:0.6px; color:#fff; text-shadow:-2px -2px 0 #090d1f,2px -2px 0 #090d1f,-2px 2px 0 #090d1f,2px 2px 0 #090d1f,0 3px 0 #090d1f; white-space:nowrap; }
    .sc-wg-title span { color:#ffe84d; }
    .sc-wg-currow { display:flex; align-items:center; gap:6px; }
    .sc-wg-gem { display:inline-flex; align-items:center; gap:5px; height:34px; padding:0 10px; border-radius:9px; border:2.5px solid #090d1f; background:#0c1433; box-shadow:0 3px 0 #090d1f; font-family:var(--sc-font,system-ui); font-size:0.86rem; color:#ffe866; white-space:nowrap; }
    .sc-wg-tabs { flex:0 0 auto; display:flex; align-items:center; justify-content:center; gap:8px; padding:8px 12px 4px; flex-wrap:wrap; }
    .sc-wg-tab { appearance:none; border:3px solid #090d1f; border-radius:10px; padding:6px 14px; background:#12245c; color:#dce8ff; font-family:var(--sc-font,system-ui); font-size:0.8rem; text-transform:uppercase; cursor:pointer; box-shadow:0 3.5px 0 #090d1f; display:inline-flex; align-items:center; gap:6px; }
    .sc-wg-tab.active { background:linear-gradient(180deg,#fff05c,#f59e0b); color:#090d1f; box-shadow:0 3.5px 0 #873e03; }
    .sc-wg-body { flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:8px max(14px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); }
    .sc-wg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(154px,1fr)); gap:12px; max-width:980px; margin:0 auto; }
    .sc-bcard { appearance:none; position:relative; padding:0; border:4px solid #090d1f; border-radius:11px; background:#0f172a; box-shadow:0 6px 0 #090d1f; overflow:hidden; cursor:pointer; display:flex; flex-direction:column; color:#fff; text-align:left; transition:transform .08s ease; }
    .sc-bcard:active { transform:translateY(3px); box-shadow:0 2px 0 #090d1f; }
    .sc-bcard.eq { border-color:#ffe84d; box-shadow:0 0 0 2px #090d1f, 0 6px 0 #090d1f, 0 0 18px rgba(255,232,77,.65); }
    .sc-bcard.locked { opacity:0.84; }
    .sc-bcard-top { height:23px; background:#1b0b2e; border-bottom:3px solid #090d1f; display:flex; align-items:center; justify-content:space-between; padding:0 7px; font-family:var(--sc-font,system-ui); font-size:0.64rem; color:#ffe866; text-transform:uppercase; }
    .sc-bcard-art { position:relative; height:96px; display:flex; flex-direction:column; align-items:center; justify-content:center; overflow:hidden; }
    .sc-bcard-art::after { content:''; position:absolute; top:0; left:0; right:0; height:32%; background:rgba(255,255,255,.22); pointer-events:none; }
    .sc-bcard-ico { font-size:3.1rem; line-height:1; filter:drop-shadow(0 4px 0 rgba(9,13,31,.55)); z-index:1; }
    .sc-bcard-img { position:relative; z-index:1; height:86px; width:86px; object-fit:contain; filter:drop-shadow(0 4px 0 rgba(9,13,31,.45)); }
    .sc-bcard-name { position:absolute; bottom:3px; left:6px; right:6px; z-index:2; font-family:var(--sc-font,system-ui); font-size:0.78rem; text-transform:uppercase; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:-1.5px -1.5px 0 #090d1f,1.5px -1.5px 0 #090d1f,-1.5px 1.5px 0 #090d1f,1.5px 1.5px 0 #090d1f,0 2px 0 #090d1f; }
    .sc-bcard-foot { position:relative; height:30px; background:#230c3b; border-top:3px solid #090d1f; display:flex; align-items:center; justify-content:center; overflow:hidden; font-family:var(--sc-font,system-ui); font-size:0.72rem; text-transform:uppercase; color:#fff; }
    .sc-bcard-foot.green { background:linear-gradient(180deg,#5df25a,#159e33); text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-foot.blue  { background:linear-gradient(180deg,#38bdf8,#0284c7); text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-foot.gold  { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#090d1f; }
    .sc-bcard-pfill { position:absolute; left:0; top:0; bottom:0; background:linear-gradient(90deg,#c026d3,#ec4899); }
    .sc-bcard-ptxt { position:relative; z-index:1; display:inline-flex; align-items:center; gap:4px; text-shadow:0 1.5px 0 #090d1f; }
    .sc-bcard-new { position:absolute; top:25px; right:-18px; z-index:3; width:68px; text-align:center; background:#63f56e; color:#090d1f; border-top:2px solid #090d1f; border-bottom:2px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.56rem; transform:rotate(38deg); box-shadow:0 2px 0 rgba(9,13,31,.4); }
    @media (max-height: 440px) { .sc-wg-grid { grid-template-columns:repeat(auto-fill,minmax(132px,1fr)); gap:9px; } .sc-bcard-art { height:76px; } .sc-bcard-img { height:68px; width:68px; } .sc-bcard-ico { font-size:2.4rem; } }
  `;
  document.head.appendChild(s);
}

export function openWardrobeGrid({ room = 'play', initialTab = 'heroes', onChanged = null, onOpenShowcase = null, onClose = null } = {}) {
  ensureWardrobeGridStyles();
  pauseAllThreeViewports();

  let mainTab = initialTab; // 'heroes' | 'helpers' | 'room'
  let roomCat = 'wallpaper';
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

  function handleRoomItemClick(it) {
    if (typeof onOpenShowcase === 'function') {
      overlay.remove();
      onOpenShowcase(it, {
        returnToGrid: () => openWardrobeGrid({ room, initialTab: 'room', onChanged, onOpenShowcase, onClose }),
        onChanged: () => { mutated = true; onChanged?.(); }
      });
      return;
    }
    const p = loadPetState();
    const owned = it.price === 0 || p.ownedItems.includes(it.id);
    if (owned) { hapticCloset(); applyEquip(p, it, true); savePetState(p, true); mutated = true; }
    else if (p.level >= it.reqLvl && p.emeralds >= it.price) {
      hapticChest(); p.emeralds -= it.price; if (!p.ownedItems.includes(it.id)) p.ownedItems.push(it.id);
      applyEquip(p, it, false); savePetState(p, true); mutated = true;
    } else return;
    if (isCloudConfigured()) syncPetState().catch(() => {});
    onChanged?.(); render();
  }

  function openCharacterDetail(group, charId) {
    hapticTap();
    overlay.remove();
    import('./skin_showcase.js').then(({ openCharacterShowcase }) => {
      openCharacterShowcase({
        group,
        charId,
        onChanged: () => { mutated = true; onChanged?.(); },
        onBackToGrid: () => openWardrobeGrid({ room, initialTab: group, onChanged, onOpenShowcase, onClose }),
        onGoHome: () => { resumeAllThreeViewports(); onClose?.({ mutated: true }); }
      });
    });
  }

  function renderCharacterCards(pet, group) {
    const list = group === 'helpers' ? HELPERS_CATALOG : HEROES_CATALOG;
    const activeId = group === 'helpers' ? (pet.roster?.activeHelper || 'piorun') : (pet.roster?.activeHero || 'lena');
    return `<div class="sc-wg-grid">${list.map((c) => {
      const st = getCharState(pet, group, c.id);
      const isAct = st.unlocked && activeId === c.id;
      const rar = RARITY_INFO[c.rarity] || RARITY_INFO.starter;
      const upCost = st.unlocked ? getUpgradeCostForPower(st.power) : null;
      const canUp = upCost !== null && (pet.coins || 0) >= upCost;
      const canUnlock = !st.unlocked && pet.emeralds >= c.unlockEmeralds;
      const pct = !st.unlocked ? Math.min(100, Math.round((pet.emeralds / Math.max(1, c.unlockEmeralds)) * 100)) : 100;
      const activeSkin = c.skins.find((s) => s.id === st.skin) || c.skins[0];
      const footHtml = isAct
        ? `<div class="sc-bcard-foot blue">✓ AKTYWNY • MOC ${st.power}</div>`
        : (st.unlocked
          ? (canUp ? `<div class="sc-bcard-foot gold">⬆ ULEPSZ • MOC ${st.power}</div>` : `<div class="sc-bcard-foot green">WYBIERZ • MOC ${st.power}</div>`)
          : (canUnlock
            ? `<div class="sc-bcard-foot green"><span class="sc-bcard-ptxt">${brawlIcon('gem', 14)} ODBLOKUJ ${c.unlockEmeralds}</span></div>`
            : `<div class="sc-bcard-foot"><div class="sc-bcard-pfill" style="width:${pct}%;"></div><span class="sc-bcard-ptxt">${brawlIcon('gem', 13)} ${pet.emeralds}/${c.unlockEmeralds}</span></div>`));

      return `<button type="button" class="sc-bcard ${isAct ? 'eq' : ''} ${st.unlocked ? '' : 'locked'}" data-char-group="${group}" data-char-id="${c.id}">
        <div class="sc-bcard-top"><span>${st.unlocked ? `MOC ${st.power}` : 'ZABLOK.'}</span><span style="color:${rar.col};">${rar.label}</span></div>
        <div class="sc-bcard-art ${rar.cls}">
          ${canUp || canUnlock ? `<span class="sc-bcard-new">${canUnlock ? 'NOWY' : 'ULEPSZ'}</span>` : ''}
          <span class="sc-bcard-ico">${activeSkin?.ico || c.ico}</span>
          <span class="sc-bcard-name">${escapeHtml(c.name)}</span>
        </div>
        ${footHtml}
      </button>`;
    }).join('')}</div>`;
  }

  function renderRoomSection(pet) {
    const subTabs = `<div class="sc-wg-tabs" style="padding-top:0;">${SHOP_CATEGORIES.map((c) => `<button type="button" class="sc-wg-tab ${roomCat === c.id ? 'active' : ''}" data-rcat="${c.id}">${escapeHtml(c.name)}</button>`).join('')}</div>`;
    if (roomCat === 'decor') {
      return `${subTabs}<div class="sc-wg-grid">${ROOM_DECOR_IDS.map((id) => {
        const m = DECOR_META[id]; const owned = pet.roomDecors.unlocked.includes(id);
        const placed = pet.roomDecors.placed.some((p) => p.id === id && p.room === room);
        const canBuy = !owned && pet.emeralds >= m.price;
        const footHtml = placed ? `<div class="sc-bcard-foot blue">✓ W POKOJU</div>` : (owned ? `<div class="sc-bcard-foot green">POSTAW!</div>` : `<div class="sc-bcard-foot ${canBuy ? 'green' : ''}"><span class="sc-bcard-ptxt">${brawlIcon('gem', 13)} ${m.price}</span></div>`);
        return `<button type="button" class="sc-bcard ${placed ? 'eq' : ''}" data-wg-decor="${id}"><div class="sc-bcard-top"><span>${owned ? '✓' : 'MEBEL'}</span><span>${m.rarity.toUpperCase()}</span></div><div class="sc-bcard-art sc-rar-${m.rarity}"><span class="sc-bcard-ico">${m.ico}</span><span class="sc-bcard-name">${escapeHtml(m.name)}</span></div>${footHtml}</button>`;
      }).join('')}</div>`;
    }
    const items = SHOP_ITEMS.filter((it) => it.cat === roomCat);
    return `${subTabs}<div class="sc-wg-grid">${items.map((it) => {
      const owned = it.price === 0 || pet.ownedItems.includes(it.id); const eq = isItemEquipped(pet, it);
      const locked = !owned && pet.level < it.reqLvl; const canBuy = !owned && !locked && pet.emeralds >= it.price;
      const footHtml = eq ? `<div class="sc-bcard-foot blue">✓ AKTYWNE</div>`
        : (owned ? `<div class="sc-bcard-foot green">WYBIERZ!</div>`
          : (locked ? `<div class="sc-bcard-foot">POZ. ${it.reqLvl}</div>`
            : `<div class="sc-bcard-foot ${canBuy ? 'green' : ''}"><span class="sc-bcard-ptxt">${brawlIcon('gem', 13)} ${it.price}</span></div>`));
      return `<button type="button" class="sc-bcard ${eq ? 'eq' : ''}" data-wg-item="${it.id}"><div class="sc-bcard-top"><span>POZ. ${it.reqLvl}</span><span>${it.rarity.toUpperCase()}</span></div><div class="sc-bcard-art sc-rar-${it.rarity}"><span class="sc-bcard-ico">${it.ico}</span><span class="sc-bcard-name">${escapeHtml(it.name)}</span></div>${footHtml}</button>`;
    }).join('')}</div>`;
  }

  function render() {
    const pet = loadPetState();
    const hCnt = countGroupOwned(pet, 'heroes');
    const pCnt = countGroupOwned(pet, 'helpers');
    const titleCount = mainTab === 'heroes' ? `${hCnt.own}/${hCnt.tot}` : (mainTab === 'helpers' ? `${pCnt.own}/${pCnt.tot}` : 'POKÓJ');

    const bodyHtml = mainTab === 'heroes'
      ? renderCharacterCards(pet, 'heroes')
      : (mainTab === 'helpers' ? renderCharacterCards(pet, 'helpers') : renderRoomSection(pet));

    overlay.innerHTML = `
      <div class="sc-wg-top">
        <button type="button" class="sc-wg-navbtn" id="sc-wg-back" aria-label="Wstecz">${brawlIcon('back', 22)}</button>
        <div class="sc-wg-title">KOLEKCJA <span>${titleCount}</span></div>
        <div class="sc-wg-currow">
          <div class="sc-wg-gem">${brawlIcon('coin', 17)} ${pet.coins || 0}</div>
          <div class="sc-wg-gem" style="color:#6ee7b7;">${brawlIcon('gem', 17)} ${pet.emeralds}</div>
          <button type="button" class="sc-wg-navbtn" id="sc-wg-home" aria-label="Wróć do Lobby">${brawlIcon('home', 22)}</button>
        </div>
      </div>
      <div class="sc-wg-tabs">
        <button type="button" class="sc-wg-tab ${mainTab === 'heroes' ? 'active' : ''}" data-mtab="heroes">🧑 BOHATEROWIE (${hCnt.own}/${hCnt.tot})</button>
        <button type="button" class="sc-wg-tab ${mainTab === 'helpers' ? 'active' : ''}" data-mtab="helpers">🐾 POMOCNICY (${pCnt.own}/${pCnt.tot})</button>
        <button type="button" class="sc-wg-tab ${mainTab === 'room' ? 'active' : ''}" data-mtab="room">🏰 POKÓJ & ARENA</button>
      </div>
      <div class="sc-wg-body">${bodyHtml}</div>`;

    overlay.querySelector('#sc-wg-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#sc-wg-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => { hapticTap(); mainTab = b.dataset.mtab; render(); }));
    overlay.querySelectorAll('[data-rcat]').forEach((b) => b.addEventListener('click', () => { hapticTap(); roomCat = b.dataset.rcat; render(); }));
    overlay.querySelectorAll('[data-char-id]').forEach((b) => b.addEventListener('click', () => openCharacterDetail(b.dataset.charGroup, b.dataset.charId)));
    overlay.querySelectorAll('[data-wg-decor]').forEach((b) => b.addEventListener('click', () => handleDecorClick(b.dataset.wgDecor)));
    overlay.querySelectorAll('[data-wg-item]').forEach((b) => b.addEventListener('click', () => {
      const it = SHOP_ITEMS.find((x) => x.id === b.dataset.wgItem);
      if (it) handleRoomItemClick(it);
    }));
    staggerCards(overlay, '.sc-bcard');
  }

  render();
}
