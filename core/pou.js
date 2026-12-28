/**
 * Królestwo Leny MAX — Studio (45), Ścieżka XP (1–50), Misje & Odznaki + Mini-Test 20s
 * Krok 4.4b | Faza 4 Ukończona! | Czysty ES Module
 */

import {
  clamp,
  loadPetState,
  savePetState,
  loadParentConfig,
  getXpProgress,
  getTotalStars,
  getDailyLimitStatus
} from './storage.js';
import { mountWorldScene } from './world.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import {
  renderMissionsSection,
  countAvailableMissionRewards,
  evaluateBadges
} from './missions.js';
import {
  openWeeklyEyeTestModal,
  getLatestEyeTestSummary
} from './eyetest.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatMinSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

export const SHOP_CATEGORIES = Object.freeze([
  { id: 'species', label: '🐾 Pupil' },
  { id: 'fur', label: '🎨 Futerko' },
  { id: 'hat', label: '👑 Głowa' },
  { id: 'wings', label: '🧚 Skrzydła' },
  { id: 'hand', label: '🪄 Łapka' },
  { id: 'aura', label: '✨ Aura' },
  { id: 'companion', label: '🐶 Towarzysz' },
  { id: 'house', label: '🏰 Pałac' },
  { id: 'garden', label: '🌸 Ogród' },
  { id: 'treat', label: '🍓 Smakołyki' }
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
  { id: 'garden_rainbow',   cat: 'garden',  val: 'garden_rainbow',   name: 'Tęczowy Łuk',       ico: '🌈', price: 185, reqLvl: 22 },

  { id: 'treat_berry',    cat: 'treat',     val: 'berry',    name: 'Leśna Truskawka',    ico: '🍓', price: 5,   reqLvl: 1, mood: 12 },
  { id: 'treat_cupcake',  cat: 'treat',     val: 'cupcake',  name: 'Złota Babeczka',     ico: '🧁', price: 8,   reqLvl: 1, mood: 20 },
  { id: 'treat_elixir',   cat: 'treat',     val: 'elixir',   name: 'Gwiazdkowy Koktajl', ico: '🍹', price: 12,  reqLvl: 1, mood: 32 }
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
  if (level >= 50) return '👑 Legenda Królestwa Leny';
  if (level >= 40) return '🌟 Królowa Gwiazd';
  if (level >= 30) return '💎 Strażniczka Kryształów';
  if (level >= 20) return '🏰 Księżniczka Fuzji';
  if (level >= 10) return '✨ Odkrywczyni Wysp';
  if (level >= 5)  return '⭐ Młoda Bohaterka';
  return '🌱 Początkująca Odkrywczyni';
}

function ensurePouStyles() {
  if (document.getElementById('kl-pou-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-pou-styles';
  style.textContent = `
    .kl-pou-wrap { display:flex; flex-direction:column; gap:14px; width:100%; max-width:1020px; min-width:0; margin:0 auto; padding:4px 0 28px; color:#f8f5ec; box-sizing:border-box; touch-action:manipulation; }
    .kl-pou-stage-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow:hidden; border-radius:22px; border:1.5px solid rgba(246,206,114,.46); background:rgba(13,19,38,.92); box-shadow:0 16px 38px rgba(4,7,20,.5); }
    .kl-pou-canvas { display:block; width:100%; height:auto; aspect-ratio:900 / 440; cursor:pointer; }
    .kl-pou-bar-under { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:12px 14px; background:linear-gradient(180deg,rgba(20,28,54,.94),rgba(13,19,38,.98)); border-top:1px solid rgba(246,206,114,.25); }
    .kl-pou-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:15px; box-shadow:0 12px 30px rgba(5,8,22,.4); }
    .kl-pou-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px; min-width:0; }
    .kl-pou-btn { appearance:none; border:1.5px solid rgba(246,206,114,.44); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:700; font-size:0.84rem; padding:8px 12px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-pou-btn-gold { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; font-weight:800; }
    .kl-pou-btn:disabled { opacity:.46; cursor:not-allowed; }
    .kl-pou-pill { appearance:none; padding:7px 12px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.8); color:#d5def5; font-size:0.82rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-pou-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-pou-xpbar { width:100%; height:10px; border-radius:999px; background:rgba(255,255,255,.11); overflow:hidden; margin:6px 0; }
    .kl-pou-xpfill { height:100%; border-radius:999px; background:linear-gradient(90deg,#62d49a,#f5c65b); }
    .kl-pou-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,135px),1fr)); gap:8px; margin-top:8px; }
    .kl-pou-stat { background:rgba(10,16,34,.78); border:1px solid rgba(246,206,114,.22); border-radius:12px; padding:9px 10px; }
    .kl-pou-stat-k { font-size:0.74rem; color:#aebce0; }
    .kl-pou-stat-v { font-size:1.05rem; font-weight:900; color:#ffe5a3; margin-top:2px; }
    .kl-pou-shop { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,155px),1fr)); gap:10px; margin-top:12px; }
    .kl-pou-item { background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.14); border-radius:15px; padding:11px 10px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:6px; }
    .kl-pou-item.equipped { border-color:#ffd978; background:linear-gradient(160deg,rgba(62,50,20,.68),rgba(18,24,48,.92)); }
    .kl-pou-item-ico { font-size:1.7rem; line-height:1; }
    .kl-pou-item-name { font-size:0.85rem; font-weight:800; color:#fff5db; }
    .kl-pou-item-meta { font-size:0.74rem; color:#aebde2; }
    .kl-pou-road { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr)); gap:10px; margin-top:10px; }
    .kl-pou-mile { background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.14); border-radius:15px; padding:12px; display:flex; flex-direction:column; gap:6px; }
    .kl-pou-mile.ready { border-color:#ffd978; background:linear-gradient(155deg,rgba(66,52,20,.72),rgba(18,24,48,.92)); }
    .kl-pou-mile.done { border-color:rgba(102,224,158,.45); opacity:.86; }
    .kl-pou-msg { min-height:20px; font-size:0.86rem; font-weight:700; color:#9bf3b4; margin-top:6px; }
    .kl-pou-name-inp { background:rgba(9,14,30,.88); border:1.5px solid rgba(246,206,114,.36); border-radius:10px; color:#fff; padding:6px 10px; font-size:0.88rem; width:135px; }
  `;
  document.head.appendChild(style);
}

function isItemEquipped(pet, item) {
  if (item.cat === 'species') return pet.species === item.val;
  if (item.cat === 'fur') return pet.furColor === item.val;
  if (item.cat === 'house') return pet.houseLevel === item.val;
  if (item.cat === 'garden') return (pet.equipped?.garden || []).includes(item.val);
  if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) {
    return pet.equipped?.[item.cat] === item.val;
  }
  return false;
}

function syncCloudQuiet() {
  if (isCloudConfigured()) syncPetState().catch(() => {});
}

export function renderKingdomView(container, callbacks = {}) {
  if (!container) return () => {};
  ensurePouStyles();

  let subTab = 'studio'; // 'studio' | 'road' | 'missions' | 'eyetest'
  let shopCat = 'hat';
  let toastMsg = '';
  let worldCtrl = null;
  let cachedPet = evaluateBadges(loadPetState());

  function refreshPetCache() {
    cachedPet = evaluateBadges(loadPetState());
    return cachedPet;
  }

  function renderPanelOnly() {
    const panelHost = container.querySelector('#kl-pou-dynamic');
    if (!panelHost) return;

    const pet = refreshPetCache();
    const cfg = loadParentConfig();
    const xpInfo = getXpProgress(pet.xp);
    const totalStars = getTotalStars(pet);
    const daily = getDailyLimitStatus(pet, cfg);
    const unclaimedLevels = LEVEL_MILESTONES.filter((m) => pet.level >= m.level && !pet.claimedLevelRewards.includes(m.level)).length;
    const readyMissions = countAvailableMissionRewards(pet);
    const eyeSummary = getLatestEyeTestSummary(pet);

    container.querySelectorAll('[data-theme]').forEach((b) => {
      b.classList.toggle('active', b.dataset.theme === (pet.dayTimeTheme || 'sunset'));
    });

    let bodyHtml = '';
    if (subTab === 'studio') {
      const catItems = SHOP_ITEMS.filter((it) => it.cat === shopCat);
      bodyHtml = `
        <div class="kl-pou-row" style="margin-top:8px;">
          ${SHOP_CATEGORIES.map((c) => `<button type="button" class="kl-pou-pill ${shopCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}
        </div>
        <div class="kl-pou-shop">
          ${catItems.map((it) => {
            const isTreat = it.cat === 'treat';
            const owned = !isTreat && (it.price === 0 || pet.ownedItems.includes(it.id));
            const equipped = !isTreat && isItemEquipped(pet, it);
            const lvlOk = pet.level >= it.reqLvl;
            const canAfford = pet.emeralds >= it.price;
            let btnHtml = '';
            if (isTreat) {
              btnHtml = `<button type="button" class="kl-pou-btn kl-pou-btn-gold" data-buy="${it.id}" ${canAfford ? '' : 'disabled'}>Nakarm (${it.price} 💎)</button>`;
            } else if (owned) {
              const toggleOff = ['hat', 'wings', 'hand', 'aura', 'companion', 'garden'].includes(it.cat) && equipped;
              btnHtml = `<button type="button" class="kl-pou-btn ${equipped ? '' : 'kl-pou-btn-gold'}" data-equip="${it.id}">${toggleOff ? 'Zdejmij' : (equipped ? '✓ Założone' : 'Załóż')}</button>`;
            } else if (!lvlOk) {
              btnHtml = `<button type="button" class="kl-pou-btn" disabled>🔒 Poz. ${it.reqLvl}</button>`;
            } else {
              btnHtml = `<button type="button" class="kl-pou-btn kl-pou-btn-gold" data-buy="${it.id}" ${canAfford ? '' : 'disabled'}>Kup ${it.price} 💎</button>`;
            }
            return `
              <div class="kl-pou-item ${equipped ? 'equipped' : ''}">
                <div class="kl-pou-item-ico">${it.ico}</div>
                <div class="kl-pou-item-name">${escapeHtml(it.name)}</div>
                <div class="kl-pou-item-meta">${isTreat ? `+${it.mood}% humoru` : (owned ? 'Posiadasz ✓' : `Poz. ${it.reqLvl} • ${it.price} 💎`)}</div>
                ${btnHtml}
              </div>`;
          }).join('')}
        </div>`;
    } else if (subTab === 'road') {
      bodyHtml = `
        <p style="margin:6px 0 8px;font-size:0.86rem;color:#c7d4f2;">
          Każda ukończona runda daje <strong>+30 XP</strong> + bonusy za trafienia i fuzję!
        </p>
        <div class="kl-pou-road">
          ${LEVEL_MILESTONES.map((m) => {
            const reached = pet.level >= m.level;
            const claimed = pet.claimedLevelRewards.includes(m.level);
            return `
              <div class="kl-pou-mile ${claimed ? 'done' : (reached ? 'ready' : '')}">
                <div style="font-weight:900;color:#ffe39d;">Poziom ${m.level}</div>
                <div style="font-size:0.85rem;color:#e6eeff;">${escapeHtml(m.title)}</div>
                <div style="margin-top:auto;">
                  ${claimed ? '<span style="font-size:0.8rem;color:#8cf2ad;font-weight:800;">✓ Odebrano</span>'
                    : (reached ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" data-claim-lvl="${m.level}">🎁 Odbierz!</button>`
                      : `<span style="font-size:0.78rem;color:#9eb0d8;">🔒 Jeszcze ${m.level - pet.level} poz.</span>`)}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    } else if (subTab === 'eyetest') {
      const histRows = eyeSummary.history.map((h) => `
        <div class="kl-pou-stat" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-size:0.82rem;color:#c9d6f2;">📅 ${escapeHtml(h.date)}</span>
          <strong style="color:#ffe5a3;">${h.minMm} mm</strong>
          <span style="font-size:0.8rem;color:#9bf3b4;">${h.correct}/${h.total} • ${h.score}/100</span>
        </div>`).join('');

      bodyHtml = `
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:10px;">
          <p style="margin:0;font-size:0.88rem;color:#d2dcf4;line-height:1.48;">
            Krótka, 20-sekundowa zabawa w okularach anaglifowych (L-Zielony / P-Czerwony): wskazujesz, w którą stronę patrzą ząbki zielonej literki <strong>E</strong>.
            ${eyeSummary.due
              ? '<br/><strong style="color:#ffe39d;">🎁 Cotygodniowy bonus jest gotowy: +40 XP i +30 💎!</strong>'
              : '<br/><span style="color:#9bf3b4;">✓ Test z tego tygodnia zaliczony! Możesz poćwiczyć ponownie dla zabawy (+10 XP).</span>'}
          </p>
          <div>
            <button type="button" id="kl-run-eyetest" class="kl-pou-btn kl-pou-btn-gold">👁️ Rozpocznij 20s Mini-Test Ostrych Oczu</button>
          </div>
          ${eyeSummary.count > 0 ? `
            <div style="font-size:0.84rem;font-weight:800;color:#ffe39d;margin-top:4px;">Ostatnie pomiary (mniejsze mm = ostrzejszy wzrok):</div>
            <div style="display:flex;flex-direction:column;gap:6px;">${histRows}</div>
          ` : '<div style="font-size:0.82rem;color:#9eb0d8;">Brak zapisanych testów — wykonaj swój pierwszy 20-sekundowy pomiar!</div>'}
        </div>`;
    } else {
      bodyHtml = '<div id="kl-missions-host"></div>';
    }

    panelHost.innerHTML = `
      <section class="kl-pou-card">
        <div class="kl-pou-row" style="justify-content:space-between;">
          <div>
            <strong style="font-size:1.12rem;color:#ffe39d;">🐾 ${escapeHtml(pet.petName)}</strong>
            <span style="font-size:0.84rem;color:#c9d6f2;margin-left:6px;">${escapeHtml(getMasterTitle(xpInfo.level))}</span>
          </div>
          <div class="kl-pou-row">
            <input id="kl-pou-name" class="kl-pou-name-inp" type="text" maxlength="20" value="${escapeHtml(pet.petName)}" aria-label="Imię pupila" />
            <button type="button" id="kl-pou-savename" class="kl-pou-btn">✏️ Zmień</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:#c5d2ef;margin-top:8px;">
          <span><strong>Poziom ${xpInfo.level} / 50</strong> (${pet.xp} XP)</span>
          <span>${xpInfo.isMax ? 'MAX!' : `${xpInfo.currentXpInLevel} / ${xpInfo.neededForNext} XP do Poz. ${xpInfo.level + 1}`}</span>
        </div>
        <div class="kl-pou-xpbar"><div class="kl-pou-xpfill" style="width:${xpInfo.pct}%;"></div></div>
        <div class="kl-pou-stats">
          <div class="kl-pou-stat"><div class="kl-pou-stat-k">💎 Szmaragdy</div><div class="kl-pou-stat-v">${pet.emeralds}</div></div>
          <div class="kl-pou-stat"><div class="kl-pou-stat-k">⭐ Gwiazdki</div><div class="kl-pou-stat-v">${totalStars} / 720</div></div>
          <div class="kl-pou-stat"><div class="kl-pou-stat-k">💛 Humor / Seria</div><div class="kl-pou-stat-v">${pet.mood}% • 🔥${pet.streakDays}d</div></div>
          <div class="kl-pou-stat"><div class="kl-pou-stat-k">⏱️ Trening dziś</div><div class="kl-pou-stat-v">${formatMinSec(daily.playedSec)} / ${daily.totalLimitMin}m</div></div>
        </div>
      </section>

      <section class="kl-pou-card">
        <div class="kl-pou-row">
          <button type="button" class="kl-pou-pill ${subTab === 'studio' ? 'active' : ''}" data-sub="studio">👗 Studio (${SHOP_ITEMS.length})</button>
          <button type="button" class="kl-pou-pill ${subTab === 'road' ? 'active' : ''}" data-sub="road">🏆 Ścieżka XP ${unclaimedLevels > 0 ? `(${unclaimedLevels} 🎁)` : ''}</button>
          <button type="button" class="kl-pou-pill ${subTab === 'missions' ? 'active' : ''}" data-sub="missions">🎯 Misje & Odznaki ${readyMissions > 0 ? `(${readyMissions} 🎁)` : ''}</button>
          <button type="button" class="kl-pou-pill ${subTab === 'eyetest' ? 'active' : ''}" data-sub="eyetest">👁️ Mini-Test 20s ${eyeSummary.due ? '✨' : ''}</button>
        </div>
        <div class="kl-pou-msg">${escapeHtml(toastMsg)}</div>
        ${bodyHtml}
      </section>`;

    bindPanelEvents(panelHost);

    if (subTab === 'missions') {
      renderMissionsSection(panelHost.querySelector('#kl-missions-host'), {
        onMessage: (msg) => { toastMsg = msg; },
        onRewardClaimed: (anim) => {
          worldCtrl?.triggerCelebration(anim || 'levelup');
          callbacks.onStateChanged?.();
          renderPanelOnly();
        }
      });
    }
  }

  function applyEquip(pet, item, allowToggleOff) {
    if (item.cat === 'species') { pet.species = item.val; return; }
    if (item.cat === 'fur') { pet.furColor = item.val; return; }
    if (item.cat === 'house') { pet.houseLevel = item.val; return; }
    if (item.cat === 'garden') {
      const g = new Set(pet.equipped?.garden || []);
      if (allowToggleOff && g.has(item.val)) g.delete(item.val);
      else g.add(item.val);
      pet.equipped.garden = [...g];
      return;
    }
    if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) {
      pet.equipped[item.cat] = (allowToggleOff && pet.equipped[item.cat] === item.val) ? null : item.val;
    }
  }

  function bindPanelEvents(host) {
    host.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
      subTab = b.dataset.sub; toastMsg = ''; renderPanelOnly();
    }));
    host.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      shopCat = b.dataset.cat; toastMsg = ''; renderPanelOnly();
    }));
    host.querySelector('#kl-run-eyetest')?.addEventListener('click', () => {
      openWeeklyEyeTestModal({
        onComplete: (res) => {
          toastMsg = `👁️ Zapisano wynik Mini-Testu: ${res.minMm} mm (${res.score}/100)!`;
          worldCtrl?.triggerCelebration('levelup');
          callbacks.onStateChanged?.();
          renderPanelOnly();
        }
      });
    });
    host.querySelector('#kl-pou-savename')?.addEventListener('click', () => {
      const val = String(host.querySelector('#kl-pou-name')?.value || '').trim();
      if (!val) return;
      const pet = loadPetState();
      pet.petName = val.slice(0, 20);
      savePetState(pet, true);
      syncCloudQuiet();
      toastMsg = `Zmieniono imię pupila na „${pet.petName}” ✨`;
      renderPanelOnly();
    });
    host.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const item = SHOP_ITEMS.find((x) => x.id === b.dataset.buy);
      if (!item) return;
      const pet = loadPetState();
      if (pet.emeralds < item.price || pet.level < item.reqLvl) return;
      pet.emeralds -= item.price;
      if (item.cat === 'treat') {
        pet.mood = Math.round(clamp(pet.mood + (item.mood || 15), 0, 100, 100));
        pet.daily.petInteractionsToday = (pet.daily.petInteractionsToday || 0) + 1;
        savePetState(pet, true);
        worldCtrl?.triggerCelebration('feed');
        toastMsg = `Mniam! ${pet.petName} uwielbia: ${item.name} (+${item.mood}% humoru)!`;
      } else {
        if (!pet.ownedItems.includes(item.id)) pet.ownedItems.push(item.id);
        applyEquip(pet, item, false);
        savePetState(pet, true);
        worldCtrl?.triggerCelebration('levelup');
        toastMsg = `Kupiono i założono: ${item.name}! 🎉`;
      }
      syncCloudQuiet();
      callbacks.onStateChanged?.();
      renderPanelOnly();
    }));
    host.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => {
      const item = SHOP_ITEMS.find((x) => x.id === b.dataset.equip);
      if (!item) return;
      const pet = loadPetState();
      applyEquip(pet, item, true);
      savePetState(pet, true);
      syncCloudQuiet();
      toastMsg = `Zaktualizowano wygląd: ${item.name} ✨`;
      renderPanelOnly();
    }));
    host.querySelectorAll('[data-claim-lvl]').forEach((b) => b.addEventListener('click', () => {
      const m = LEVEL_MILESTONES.find((x) => x.level === Number(b.dataset.claimLvl));
      if (!m) return;
      const pet = loadPetState();
      if (pet.level < m.level || pet.claimedLevelRewards.includes(m.level)) return;
      pet.claimedLevelRewards.push(m.level);
      pet.emeralds += m.emeralds;
      if (m.unlockItem && !pet.ownedItems.includes(m.unlockItem)) {
        pet.ownedItems.push(m.unlockItem);
        const item = SHOP_ITEMS.find((x) => x.id === m.unlockItem);
        if (item) applyEquip(pet, item, false);
      }
      savePetState(pet, true);
      worldCtrl?.triggerCelebration('levelup');
      syncCloudQuiet();
      toastMsg = `🎁 Odebrano nagrodę Poziomu ${m.level}: ${m.title}!`;
      callbacks.onStateChanged?.();
      renderPanelOnly();
    }));
  }

  function petTheCompanion() {
    const pet = loadPetState();
    pet.mood = Math.round(clamp(pet.mood + 5, 0, 100, 100));
    pet.daily.petInteractionsToday = (pet.daily.petInteractionsToday || 0) + 1;
    savePetState(pet, true);
    worldCtrl?.triggerCelebration('pet');
    syncCloudQuiet();
    toastMsg = `💛 ${pet.petName} mruczy ze szczęścia! (Humor: ${pet.mood}%)`;
    renderPanelOnly();
  }

  const initTheme = cachedPet.dayTimeTheme || 'sunset';
  container.innerHTML = `
    <div class="kl-pou-wrap">
      <section class="kl-pou-stage-card">
        <canvas id="kl-world-canvas" class="kl-pou-canvas" title="Kliknij pupila, aby go pogłaskać!"></canvas>
        <div class="kl-pou-bar-under">
          <div class="kl-pou-row">
            <button type="button" class="kl-pou-pill ${initTheme === 'sunset' ? 'active' : ''}" data-theme="sunset">🌅 Zachód</button>
            <button type="button" class="kl-pou-pill ${initTheme === 'day' ? 'active' : ''}" data-theme="day">☀️ Dzień</button>
            <button type="button" class="kl-pou-pill ${initTheme === 'night' ? 'active' : ''}" data-theme="night">🌌 Noc</button>
          </div>
          <div class="kl-pou-row">
            <button type="button" id="kl-btn-pet" class="kl-pou-btn">💛 Pogłaszcz</button>
            <button type="button" id="kl-btn-play-now" class="kl-pou-btn kl-pou-btn-gold">🎮 Zagraj teraz</button>
          </div>
        </div>
      </section>
      <div id="kl-pou-dynamic" style="display:flex;flex-direction:column;gap:14px;"></div>
    </div>`;

  worldCtrl = mountWorldScene(container.querySelector('#kl-world-canvas'), {
    getPetState: () => cachedPet,
    onPetTap: () => petTheCompanion()
  });

  container.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => {
    const pet = loadPetState();
    pet.dayTimeTheme = b.dataset.theme;
    savePetState(pet, true);
    syncCloudQuiet();
    renderPanelOnly();
  }));
  container.querySelector('#kl-btn-pet')?.addEventListener('click', () => petTheCompanion());
  container.querySelector('#kl-btn-play-now')?.addEventListener('click', () => callbacks.onGoToGames?.());

  renderPanelOnly();
  return function destroy() { worldCtrl?.destroy(); worldCtrl = null; };
}
