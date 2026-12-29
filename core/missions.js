/**
 * Królestwo Leny v8.23 — Zadania na Odłamki (X/7) + Animacja Zielonego Ptaszka i Ukrywanie Odebranych
 * Odebrane zadania i skrzynie odhaczają się zielonym ptaszkiem, płynnie znikają i przy kolejnym wejściu już nie zaśmiecają listy!
 */

import {
  clamp, loadPetState, savePetState, loadSessions,
  calcLevelFromXp, getGameStars, addDropShards, DROP_SHARDS_NEEDED
} from './storage.js';
import { openRewardRevealModal } from './drops.js';
import { ISLANDS, getGamesByIsland } from '../games/registry.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

// Zapamiętuje wyłącznie świeżo odebrane elementy w tej wizycie, by odegrać na nich animację zielonego ptaszka!
const pendingCheckAnim = new Set();

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function getIslandStarsCount(pet, islandId) {
  return getGamesByIsland(islandId).reduce((sum, g) => sum + getGameStars(pet, g.id).total, 0);
}
function getRgStarsCount(pet) {
  return ISLANDS.filter((i) => i.mode === 'dichoptic').reduce((sum, i) => sum + getIslandStarsCount(pet, i.id), 0);
}

export const DAILY_MISSIONS = Object.freeze([
  { id: 'm_round1',  ico: '🎮', title: 'Rozgrzewka: ukończ 1 rundę dziś',           target: 1,  shards: 1, xp: 10, emeralds: 6,  get: (p) => p.daily.roundsToday || 0 },
  { id: 'm_round3',  ico: '⚡', title: 'Trzy fale: ukończ 3 rundy dziś',            target: 3,  shards: 1, xp: 15, emeralds: 8,  get: (p) => p.daily.roundsToday || 0 },
  { id: 'm_round6',  ico: '🔥', title: 'Super seria: ukończ 6 rund dziś',           target: 6,  shards: 2, xp: 25, emeralds: 12, get: (p) => p.daily.roundsToday || 0 },
  { id: 'm_time10',  ico: '⏱️', title: '10 minut treningu oczu dziś',               target: 10, shards: 2, xp: 20, emeralds: 10, get: (p) => Math.floor((p.daily.playSec || 0) / 60) },
  { id: 'm_games2',  ico: '🗺️', title: 'Odkrywczyni: zagraj w 2 różne gry dziś',    target: 2,  shards: 1, xp: 15, emeralds: 8,  get: (p) => (p.daily.gamesPlayedToday || []).length },
  { id: 'm_stars4',  ico: '⭐', title: 'Łowczyni gwiazdek: zdobądź 4⭐ dziś',       target: 4,  shards: 1, xp: 15, emeralds: 8,  get: (p) => p.daily.starsEarnedToday || 0 },
  { id: 'm_acc80',   ico: '🎯', title: 'Sokoli wzrok: runda z celnością ≥80%',      target: 1,  shards: 1, xp: 18, emeralds: 9,  get: (p) => p.daily.highAccRoundsToday || 0 },
  { id: 'm_fusion3', ico: '💫', title: 'Moc Fuzji: złap 3 obiekty Fuzji dziś',      target: 3,  shards: 1, xp: 18, emeralds: 10, get: (p) => p.daily.fusionCaughtToday || 0 },
  { id: 'm_break1',  ico: '🌿', title: 'Przerwa 20-20-20: daj oczom odpocząć!',     target: 1,  shards: 1, xp: 15, emeralds: 8,  get: (p) => p.daily.breaksCompleted || 0 },
  { id: 'm_pet2',    ico: '💛', title: 'Opieka: nakarm, umyj lub pogłaszcz 2 razy', target: 2,  shards: 1, xp: 10, emeralds: 5,  get: (p) => p.daily.petInteractionsToday || 0 },
  { id: 'm_pl1',     ico: '🩹', title: 'Trening w Taśmie: ukończ 1 ćwiczenie PL',   target: 1,  shards: 1, xp: 18, emeralds: 9,  get: (p) => p.daily.plRoundsToday || 0 },
  { id: 'm_pact1',   ico: '🌊', title: 'Akcja bez R/G: ukończ 1 grę akcji w taśmie',target: 1,  shards: 1, xp: 15, emeralds: 8,  get: (p) => p.daily.patchActionRoundsToday || 0 }
]);

export const DAILY_CHESTS = Object.freeze([
  { id: 'bronze', ico: '🥉', name: 'Skrzynia 3/12',  need: 3,  shards: 2, emeralds: 18, xp: 15 },
  { id: 'silver', ico: '🥈', name: 'Skrzynia 6/12',  need: 6,  shards: 3, emeralds: 30, xp: 25 },
  { id: 'gold',   ico: '👑', name: 'Skrzynia 10/12', need: 10, shards: 7, emeralds: 45, xp: 45 }
]);

export const ISLAND_CHEST_TIERS = Object.freeze([
  { need: 15, shards: 2, emeralds: 20, xp: 20, ico: '🎁' },
  { need: 40, shards: 4, emeralds: 40, xp: 35, ico: '💎' },
  { need: 80, shards: 7, emeralds: 75, xp: 60, ico: '👑' }
]);

export const BADGES_CATALOG = Object.freeze([
  { id: 'b_r1',   ico: '🌱', name: 'Pierwszy Krok',       desc: 'Ukończ 1. rundę',                 check: (p) => p.totalRounds >= 1 },
  { id: 'b_r5',   ico: '🎮', name: 'Rozgrzewka',          desc: 'Ukończ 5 rund',                   check: (p) => p.totalRounds >= 5 },
  { id: 'b_r15',  ico: '⚡', name: 'Stały Trening',       desc: 'Ukończ 15 rund',                  check: (p) => p.totalRounds >= 15 },
  { id: 'b_r30',  ico: '🚀', name: 'Twarda Zawodniczka',  desc: 'Ukończ 30 rund',                  check: (p) => p.totalRounds >= 30 },
  { id: 'b_r60',  ico: '🌟', name: 'Weteranka Fuzji',     desc: 'Ukończ 60 rund',                  check: (p) => p.totalRounds >= 60 },
  { id: 'b_r120', ico: '🏆', name: 'Mistrzyni Stulecia',  desc: 'Ukończ 120 rund',                 check: (p) => p.totalRounds >= 120 },
  { id: 'b_t30',  ico: '⏱️', name: 'Pół Godziny Mocy',    desc: 'Łącznie 30 min gry',              check: (p) => p.totalPlaySec >= 1800 },
  { id: 'b_t180', ico: '⌛', name: '3 Godziny Super-Oczu',desc: 'Łącznie 180 min gry',             check: (p) => p.totalPlaySec >= 10800 },
  { id: 'b_s3',   ico: '🔥', name: '3 Dni z Rzędu',       desc: 'Seria 3 dni',                     check: (p) => p.streakDays >= 3 },
  { id: 'b_s7',   ico: '🔥', name: 'Tydzień Mocy',        desc: 'Seria 7 dni',                     check: (p) => p.streakDays >= 7 },
  { id: 'b_s14',  ico: '🌋', name: '2 Tygodnie!',         desc: 'Seria 14 dni',                    check: (p) => p.streakDays >= 14 },
  { id: 'b_s30',  ico: '☀️', name: 'Miesiąc Bohaterki',   desc: 'Seria 30 dni',                    check: (p) => p.streakDays >= 30 },
  { id: 'b_br1',  ico: '🌿', name: 'Zdrowe Oczka',        desc: 'Wykonaj przerwę 20-20-20',        check: (p) => (p.daily.breaksCompleted || 0) >= 1 },
  { id: 'b_br3',  ico: '🌲', name: 'Mistrzyni Relaksu',   desc: '3 przerwy 20-20-20 w 1 dzień',    check: (p) => (p.daily.breaksCompleted || 0) >= 3 },
  { id: 'b_l3',   ico: '🐾', name: 'Poziom 3',            desc: 'Osiągnij Poz. 3 Pupila',          check: (p) => p.level >= 3 },
  { id: 'b_l10',  ico: '🐶', name: 'Poziom 10',           desc: 'Osiągnij Poz. 10 Pupila',         check: (p) => p.level >= 10 },
  { id: 'b_l20',  ico: '🏰', name: 'Poziom 20',           desc: 'Osiągnij Poz. 20 Pupila',         check: (p) => p.level >= 20 },
  { id: 'b_l30',  ico: '👑', name: 'Poziom 30',           desc: 'Osiągnij Poz. 30 Pupila',         check: (p) => p.level >= 30 },
  { id: 'b_l40',  ico: '✨', name: 'Królowa Gwiazd',      desc: 'Osiągnij Poz. 40 Pupila',         check: (p) => p.level >= 40 },
  { id: 'b_l50',  ico: '🌈', name: 'Legenda Poz. 50',     desc: 'Maksymalny Poziom 50!',           check: (p) => p.level >= 50 },
  { id: 'b_st5',  ico: '⭐', name: 'Pierwsze 5 Gwiazdek', desc: '5⭐ w Okularach R/G',              check: (p) => getRgStarsCount(p) >= 5 },
  { id: 'b_st25', ico: '⭐', name: 'Konstelacja 25⭐',    desc: '25⭐ w Okularach R/G',             check: (p) => getRgStarsCount(p) >= 25 },
  { id: 'b_st75', ico: '🌠', name: 'Deszcz Gwiazd 75⭐',  desc: '75⭐ w Okularach R/G',             check: (p) => getRgStarsCount(p) >= 75 },
  { id: 'b_st200',ico: '🌌', name: 'Galaktyka 200⭐',     desc: '200⭐ w Okularach R/G',            check: (p) => getRgStarsCount(p) >= 200 },
  { id: 'b_i1',   ico: '🌟', name: 'Bohaterka Wyspy 1',   desc: '15⭐ na Wyspie Śledzenia',        check: (p) => getIslandStarsCount(p, 1) >= 15 },
  { id: 'b_i2',   ico: '💎', name: 'Bohaterka Wyspy 2',   desc: '15⭐ na Wyspie Sakkad',           check: (p) => getIslandStarsCount(p, 2) >= 15 },
  { id: 'b_i3',   ico: '🎯', name: 'Bohaterka Wyspy 3',   desc: '15⭐ na Wyspie Precyzji',         check: (p) => getIslandStarsCount(p, 3) >= 15 },
  { id: 'b_i4',   ico: '🧩', name: 'Bohaterka Wyspy 4',   desc: '15⭐ na Wyspie Fuzji',            check: (p) => getIslandStarsCount(p, 4) >= 15 },
  { id: 'b_acc85',ico: '🎯', name: 'Bystre Oko',          desc: 'Runda z celnością ≥85%',          check: (_p, s) => s.some((x) => (x.accuracyPct || 0) >= 85) },
  { id: 'b_acc95',ico: '🦅', name: 'Perfekcja 95%',       desc: 'Runda z celnością ≥95%',          check: (_p, s) => s.some((x) => (x.accuracyPct || 0) >= 95) },
  { id: 'b_nocol',ico: '🛡️', name: 'Bez Skazy',           desc: 'Runda ≥75% i 0 kolizji',          check: (_p, s) => s.some((x) => (x.accuracyPct || 0) >= 75 && (x.collisions || 0) === 0) },
  { id: 'b_cmb10',ico: '💥', name: 'Combo 10!',           desc: 'Osiągnij 10 trafień z rzędu',     check: (_p, s) => s.some((x) => (x.maxCombo || 0) >= 10) },
  { id: 'b_mast', ico: '👑', name: 'Mistrzowski Poziom',  desc: 'Zdobądź ⭐ na Poz. 6 lub wyżej',  check: (p) => Object.values(p.stars || {}).some((m) => [6,7,8,9,10].some((l) => (m[String(l)] || 0) >= 1)) },
  { id: 'b_fus10',ico: '💫', name: 'Mistrzyni Fuzji',     desc: 'Runda z 100% fuzji dwuocznej',    check: (_p, s) => s.some((x) => x.fusionCatchPct === 100) },
  { id: 'b_h2',   ico: '🏘️', name: 'Willa Leny',          desc: 'Rozbuduj Rezydencję na Poz. 2',   check: (p) => p.houseLevel >= 2 },
  { id: 'b_h3',   ico: '🏰', name: 'Zamek Leny',          desc: 'Rozbuduj Rezydencję na Poz. 3',   check: (p) => p.houseLevel >= 3 },
  { id: 'b_h4',   ico: '👑', name: 'Kryształowy Pałac',   desc: 'Rozbuduj Rezydencję na Poz. 4',   check: (p) => p.houseLevel >= 4 },
  { id: 'b_it8',  ico: '👗', name: 'Mała Stylistka',      desc: 'Posiadaj 8 elementów w Szafie',   check: (p) => (p.ownedItems || []).length >= 8 },
  { id: 'b_it20', ico: '✨', name: 'Kolekcjonerka 20+',   desc: 'Posiadaj 20 elementów w Szafie',  check: (p) => (p.ownedItems || []).length >= 20 },
  { id: 'b_ch3',  ico: '🎁', name: 'Królowa Misji',       desc: 'Otwórz Złotą Skrzynię 10/12',     check: (p) => (p.daily.chestsClaimed || []).includes('gold') },
  { id: 'b_pl1',  ico: '🌊', name: 'Pierwsza Łatka Gabora', desc: 'Ukończ rundę Łatek Gabora w taśmie', check: (p, s) => Boolean((p.stars?.gabor && Object.values(p.stars.gabor).some((v) => v >= 1)) || s.some((x) => x.gameId === 'gabor')) },
  { id: 'b_pl_con',ico: '👁️',name: 'Mistrzyni Kontrastu',   desc: 'Próg ≤25% w Gaborze lub Landolt C',  check: (p) => Boolean((p.plBestThresholds?.gabor && p.plBestThresholds.gabor <= 25) || (p.plBestThresholds?.hunt && p.plBestThresholds.hunt <= 25)) },
  { id: 'b_pl_crd',ico: '🧱',name: 'Pogromczyni Ścisku',    desc: 'Próg odstępu ≤1,25× w E w Ścisku',   check: (p) => Boolean(p.plBestThresholds?.crowding && p.plBestThresholds.crowding <= 1.25) },
  { id: 'b_pl_ver',ico: '📏',name: 'Laserowe Oko Vernier',  desc: 'Przesunięcie ≤1,1 mm w Vernier',     check: (p) => Boolean(p.plBestThresholds?.vernier && p.plBestThresholds.vernier <= 1.1) },
  { id: 'b_dual',  ico: '🏅',name: 'Bohaterka Obu Trybów',  desc: 'R/G + Matowa Taśma jednego dnia!',   check: (p) => (p.daily.dichopticRoundsToday || 0) >= 1 && (p.daily.patchRoundsToday || 0) >= 1 },
  { id: 'b_care_fed',  ico: '🍎', name: 'Kuchmistrzyni', desc: 'Nakarm pupila 3 razy w 1 dzień',    check: (p) => (p.daily.fedToday || 0) >= 3 },
  { id: 'b_care_bath', ico: '🛁', name: 'Czyścioszek',   desc: 'Wykąp pupila gąbką i prysznicem!',  check: (p) => (p.daily.washedToday || 0) >= 1 },
  { id: 'b_care_sleep',ico: '🌙', name: 'Dobranocka',    desc: 'Połóż pupila spać w sypialni!',     check: (p) => (p.daily.sleptToday || 0) >= 1 },
  { id: 'b_pl_mot',    ico: '✨', name: 'Mistrzyni Świetlików', desc: 'Ukończ rundę Świetlików MOT', check: (p, s) => Boolean((p.stars?.mot && Object.values(p.stars.mot).some((v) => v >= 1)) || s.some((x) => x.gameId === 'mot')) },
  { id: 'b_pl_read',   ico: '📖', name: 'Mistrzyni Czytania',   desc: 'Próg ≤1,40× w Wykreślance Liter', check: (p) => Boolean(p.plBestThresholds?.reading && p.plBestThresholds.reading <= 1.4) }
]);

export function evaluateBadges(pet = loadPetState()) {
  const sessions = loadSessions(); const owned = new Set(pet.badges || []); let added = 0;
  for (const b of BADGES_CATALOG) {
    if (owned.has(b.id)) continue;
    try { if (b.check(pet, sessions)) { owned.add(b.id); added += 1; } } catch { /* ok */ }
  }
  if (added > 0) { pet.badges = [...owned]; return savePetState(pet, true); }
  return pet;
}

export function countAvailableMissionRewards(pet = loadPetState()) {
  let ready = 0;
  const claimedM = pet.daily?.missionsClaimed || [];
  for (const m of DAILY_MISSIONS) if (!claimedM.includes(m.id) && m.get(pet) >= m.target) ready += 1;
  const claimedC = pet.daily?.chestsClaimed || [];
  for (const ch of DAILY_CHESTS) if (!claimedC.includes(ch.id) && claimedM.length >= ch.need) ready += 1;
  const claimedI = pet.islandChestsClaimed || [];
  for (const isl of ISLANDS) {
    const stars = getIslandStarsCount(pet, isl.id);
    for (const tier of ISLAND_CHEST_TIERS) if (!claimedI.includes(`island${isl.id}_${tier.need}`) && stars >= tier.need) ready += 1;
  }
  return ready;
}

function syncCloudQuiet() { if (isCloudConfigured()) syncPetState().catch(() => {}); }

function ensureMissionStyles() {
  let style = document.getElementById('kl-mis-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-mis-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-mis-sec { margin-top:12px; }
    .kl-mis-h { margin:0 0 8px; font-size:0.94rem; font-weight:900; color:#ffe680; }
    .kl-mis-chests { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr)); gap:9px; margin-bottom:10px; }
    .kl-mis-chest { position:relative; overflow:hidden; background:#121b3d; border:2px solid #1b2754; border-radius:14px; padding:10px; text-align:center; display:flex; flex-direction:column; gap:5px; transition:opacity .36s ease, transform .36s ease; }
    .kl-mis-chest.ready { border-color:#ffe047; background:linear-gradient(155deg,#523e16,#1b244d); }
    .kl-mis-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,255px),1fr)); gap:9px; }
    .kl-mis-row { position:relative; overflow:hidden; background:#121b3d; border:2px solid #1b2754; border-radius:14px; padding:10px 12px; display:flex; flex-direction:column; gap:6px; transition:opacity .36s ease, transform .36s ease; }
    .kl-mis-row.ready { border-color:#ffe047; background:linear-gradient(155deg,#3d321c,#141d42); }
    .kl-mis-bar { width:100%; height:7px; border-radius:999px; background:rgba(0,0,0,.35); overflow:hidden; }
    .kl-mis-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#5ee89b,#ffe047); }
    .kl-mis-all-done { background:linear-gradient(145deg,rgba(26,92,62,.52),rgba(16,28,54,.88)); border:2px solid #4ade80; border-radius:14px; padding:11px 14px; text-align:center; font-size:0.86rem; font-weight:900; color:#bbf7d2; }

    /* Animacja zielonego ptaszka odhaczenia i płynnego znikania */
    .kl-just-done { border-color:#4ade80 !important; background:linear-gradient(155deg,#185e3d,#112b38) !important; box-shadow:0 0 18px rgba(74,222,128,.45); }
    .kl-done-ov { position:absolute; inset:0; z-index:3; background:rgba(12,56,36,.84); display:flex; align-items:center; justify-content:center; gap:8px; pointer-events:none; }
    .kl-done-circle { width:34px; height:34px; border-radius:50%; background:linear-gradient(180deg,#5ef09b,#1ea35a); border:2.5px solid #0e1224; color:#062413; font-size:1.25rem; font-weight:900; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 0 #0a4d28; animation:klCheckPop .42s cubic-bezier(.18,1.4,.35,1) both; }
    .kl-done-txt { font-size:0.9rem; font-weight:900; color:#d8ffe8; letter-spacing:0.5px; text-shadow:0 1.5px 0 #0b2416; animation:klCheckPop .42s .06s cubic-bezier(.18,1.4,.35,1) both; }
    .kl-vanish { opacity:0 !important; transform:scale(0.76) translateY(-10px) !important; pointer-events:none !important; }
    @keyframes klCheckPop { 0% { transform:scale(0.25) rotate(-14deg); opacity:0; } 70% { transform:scale(1.16) rotate(4deg); opacity:1; } 100% { transform:scale(1) rotate(0); opacity:1; } }
  `;
}

const DONE_BADGE_HTML = '<div class="kl-done-ov"><span class="kl-done-circle">✓</span><span class="kl-done-txt">ZROBIONE!</span></div>';

export function renderMissionsSection(hostEl, { onRewardClaimed } = {}) {
  if (!hostEl) return;
  ensureMissionStyles();
  const pet = evaluateBadges(loadPetState());
  const claimedM = pet.daily?.missionsClaimed || [];
  const claimedC = pet.daily?.chestsClaimed || [];
  const claimedI = pet.islandChestsClaimed || [];

  // Pokazuj WYŁĄCZNIE nieodebrane + te, które właśnie zostały odebrane (do odegrania animacji ptaszka!)
  const visibleChests = DAILY_CHESTS.filter((ch) => !claimedC.includes(ch.id) || pendingCheckAnim.has(`ch:${ch.id}`));
  const chestsHtml = visibleChests.length
    ? `<div class="kl-mis-chests" id="kl-mis-chests-grid">${visibleChests.map((ch) => {
        const anim = pendingCheckAnim.has(`ch:${ch.id}`);
        const ready = !anim && claimedM.length >= ch.need;
        const rewardLabel = ch.shards >= DROP_SHARDS_NEEDED ? '🌟 3D Drop!' : `⭐ +${ch.shards}/${DROP_SHARDS_NEEDED} Drop`;
        return `<div class="kl-mis-chest ${anim ? 'kl-just-done' : (ready ? 'ready' : '')}" ${anim ? `data-anim-key="ch:${ch.id}" data-anim-grid="chests"` : ''}>
          <div style="font-size:1.5rem;">${ch.ico}</div>
          <strong style="font-size:0.84rem;color:#ffe680;">${ch.name}</strong>
          <span style="font-size:0.74rem;color:#c9d8f5;">${rewardLabel} • +${ch.emeralds}💎</span>
          ${ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" data-claim-chest="${ch.id}">🎁 Otwórz!</button>` : `<span style="font-size:0.74rem;color:#9eb0d8;">${claimedM.length} / ${ch.need} zadań</span>`}
          ${anim ? DONE_BADGE_HTML : ''}
        </div>`;
      }).join('')}</div>`
    : '<div class="kl-mis-all-done">👑 Wszystkie 3 Skrzynie Dnia otwarte! Wróć jutro po nowe!</div>';

  const visibleMissions = DAILY_MISSIONS
    .filter((m) => !claimedM.includes(m.id) || pendingCheckAnim.has(`mis:${m.id}`))
    .sort((a, b) => {
      const aPri = pendingCheckAnim.has(`mis:${a.id}`) ? 0 : (a.get(pet) >= a.target ? 1 : 2);
      const bPri = pendingCheckAnim.has(`mis:${b.id}`) ? 0 : (b.get(pet) >= b.target ? 1 : 2);
      return aPri - bPri;
    });

  const missionsHtml = visibleMissions.length
    ? `<div class="kl-mis-list" id="kl-mis-list-grid">${visibleMissions.map((m) => {
        const anim = pendingCheckAnim.has(`mis:${m.id}`);
        const cur = Math.min(m.target, m.get(pet)); const pct = Math.round(clamp((cur / m.target) * 100, 0, 100, 0));
        const ready = !anim && cur >= m.target;
        return `<div class="kl-mis-row ${anim ? 'kl-just-done' : (ready ? 'ready' : '')}" ${anim ? `data-anim-key="mis:${m.id}" data-anim-grid="missions"` : ''}>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="font-size:0.83rem;color:#fff6df;">${m.ico} ${escapeHtml(m.title)}</strong>
            <span style="font-size:0.73rem;color:#ffe680;white-space:nowrap;">⭐+${m.shards} • +${m.emeralds}💎</span>
          </div>
          <div class="kl-mis-bar"><div class="kl-mis-fill" style="width:${pct}%;"></div></div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.74rem;color:#b8c7ea;">
            <span>Postęp: ${cur} / ${m.target}</span>
            ${ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="padding:5px 11px;font-size:0.76rem;" data-claim-mis="${m.id}">🎁 Odbierz</button>` : '<span>W toku</span>'}
          </div>
          ${anim ? DONE_BADGE_HTML : ''}
        </div>`;
      }).join('')}</div>`
    : '<div class="kl-mis-all-done">🌟 Brawo! Wszystkie dzisiejsze zadania zostały ukończone!</div>';

  // Wyspy pokazują tylko nieodebrane skrzynie (lub właśnie odhaczoną); gdy cała wyspa zrobiona -> znika!
  const visibleIslands = ISLANDS.map((isl) => {
    const stars = getIslandStarsCount(pet, isl.id);
    const tiers = ISLAND_CHEST_TIERS.filter((t) => {
      const k = `island${isl.id}_${t.need}`;
      return !claimedI.includes(k) || pendingCheckAnim.has(`isl:${k}`);
    });
    return { isl, stars, tiers };
  }).filter((x) => x.tiers.length > 0);

  const islandsHtml = visibleIslands.length
    ? `<div class="kl-mis-list">${visibleIslands.map(({ isl, stars, tiers }) => {
        const justFinishedAll = tiers.every((t) => pendingCheckAnim.has(`isl:island${isl.id}_${t.need}`));
        const btns = tiers.map((tier) => {
          const key = `island${isl.id}_${tier.need}`;
          const anim = pendingCheckAnim.has(`isl:${key}`);
          const ready = !anim && stars >= tier.need;
          if (anim) return `<span class="kl-pou-pill" style="background:#1ea35a;color:#fff;border-color:#4ade80;" data-anim-key="isl:${key}">✓ ${tier.need}⭐</span>`;
          if (ready) return `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="padding:5px 10px;font-size:0.75rem;" data-claim-isl="${key}">${tier.ico} ${tier.need}⭐</button>`;
          return `<span class="kl-pou-pill" style="opacity:.55;cursor:default;">🔒 ${tier.need}⭐</span>`;
        }).join('');
        return `<div class="kl-mis-row ${justFinishedAll ? 'kl-just-done' : ''}" ${justFinishedAll ? `data-anim-key="islrow:${isl.id}"` : ''}>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><strong style="font-size:0.83rem;color:#ffe680;">${isl.icon} ${escapeHtml(isl.shortName)}</strong><span style="font-size:0.76rem;color:#c9d6f2;">⭐ ${stars}</span></div>
          <div class="kl-pou-row">${btns}</div>
          ${justFinishedAll ? DONE_BADGE_HTML : ''}
        </div>`;
      }).join('')}</div>`
    : '<div class="kl-mis-all-done">🏝️ Wszystkie Skrzynie Wysp zdobyte!</div>';

  hostEl.innerHTML = `
    <div class="kl-mis-sec"><h4 class="kl-mis-h">🎁 Skrzynie Dnia (ukończone: ${claimedM.length} / 12)</h4>${chestsHtml}</div>
    <div class="kl-mis-sec"><h4 class="kl-mis-h">📋 Zadania Dzienne (pozostało: ${Math.max(0, DAILY_MISSIONS.length - claimedM.length)})</h4>${missionsHtml}</div>
    <div class="kl-mis-sec"><h4 class="kl-mis-h">🏝️ Skrzynie Gwiazdek na Wyspach</h4>${islandsHtml}</div>`;

  // Wyczyść kolejkę animacji (przy kolejnym wejściu odebranych elementów już NIE będzie!) i odpal płynne znikanie!
  const animEls = [...hostEl.querySelectorAll('[data-anim-key]')];
  pendingCheckAnim.clear();
  animEls.forEach((el) => {
    window.setTimeout(() => {
      if (!el.isConnected) return;
      el.classList.add('kl-vanish');
      window.setTimeout(() => {
        if (!el.isConnected) return;
        const parent = el.parentElement;
        const gridKind = el.dataset.animGrid;
        el.remove();
        if (parent && parent.children.length === 0) {
          const msg = gridKind === 'chests'
            ? '👑 Wszystkie 3 Skrzynie Dnia otwarte! Wróć jutro po nowe!'
            : '🌟 Brawo! Wszystkie dzisiejsze zadania zostały ukończone!';
          parent.outerHTML = `<div class="kl-mis-all-done">${msg}</div>`;
        }
      }, 370);
    }, 680);
  });

  hostEl.querySelectorAll('[data-claim-mis]').forEach((b) => b.addEventListener('click', () => {
    const m = DAILY_MISSIONS.find((x) => x.id === b.dataset.claimMis); if (!m) return;
    const p = loadPetState(); if (p.daily.missionsClaimed.includes(m.id) || m.get(p) < m.target) return;
    p.daily.missionsClaimed.push(m.id); p.emeralds += m.emeralds; p.xp += m.xp; p.level = calcLevelFromXp(p.xp);
    savePetState(p, true);
    const sh = addDropShards(m.shards, { level: 5, stars: 2 });
    pendingCheckAnim.add(`mis:${m.id}`);
    syncCloudQuiet();
    openRewardRevealModal({
      title: 'ZADANIE UKOŃCZONE!', icon: m.ico,
      lines: [`⭐ +${m.shards} Odłamek do 3D Dropu!`, `💎 +${m.emeralds} Szmaragdów`, `✨ +${m.xp} XP`],
      shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0,
      onClose: () => onRewardClaimed?.()
    });
  }));

  hostEl.querySelectorAll('[data-claim-chest]').forEach((b) => b.addEventListener('click', () => {
    const ch = DAILY_CHESTS.find((x) => x.id === b.dataset.claimChest); if (!ch) return;
    const p = loadPetState(); if (p.daily.chestsClaimed.includes(ch.id) || p.daily.missionsClaimed.length < ch.need) return;
    p.daily.chestsClaimed.push(ch.id); p.emeralds += ch.emeralds; p.xp += ch.xp; p.level = calcLevelFromXp(p.xp);
    savePetState(p, true);
    const sh = addDropShards(ch.shards, { level: ch.need >= 10 ? 8 : 6, stars: 3 });
    pendingCheckAnim.add(`ch:${ch.id}`);
    syncCloudQuiet();
    openRewardRevealModal({
      title: `OTWARTO: ${ch.name}!`, icon: ch.ico,
      lines: [ch.shards >= DROP_SHARDS_NEEDED ? '🌟 WYKUTO 3D GWIEZDNY DROP!' : `⭐ +${ch.shards} Odłamki do 3D Dropu!`, `💎 +${ch.emeralds} Szmaragdów`, `✨ +${ch.xp} XP`],
      shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0,
      onClose: () => onRewardClaimed?.()
    });
  }));

  hostEl.querySelectorAll('[data-claim-isl]').forEach((b) => b.addEventListener('click', () => {
    const match = /^island(\d)_(\d+)$/.exec(b.dataset.claimIsl || ''); if (!match) return;
    const islId = Number(match[1]); const need = Number(match[2]);
    const tier = ISLAND_CHEST_TIERS.find((t) => t.need === need); if (!tier) return;
    const p = loadPetState(); if (p.islandChestsClaimed.includes(b.dataset.claimIsl) || getIslandStarsCount(p, islId) < need) return;
    p.islandChestsClaimed.push(b.dataset.claimIsl); p.emeralds += tier.emeralds; p.xp += tier.xp; p.level = calcLevelFromXp(p.xp);
    savePetState(p, true);
    const sh = addDropShards(tier.shards, { level: need >= 80 ? 9 : 6, stars: 3 });
    pendingCheckAnim.add(`isl:${b.dataset.claimIsl}`);
    syncCloudQuiet();
    openRewardRevealModal({
      title: `SKRZYNIA WYSPY ${islId} (${need}⭐)!`, icon: tier.ico,
      lines: [tier.shards >= DROP_SHARDS_NEEDED ? '🌟 WYKUTO 3D GWIEZDNY DROP!' : `⭐ +${tier.shards} Odłamki do 3D Dropu!`, `💎 +${tier.emeralds} Szmaragdów`, `✨ +${tier.xp} XP`],
      shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0,
      onClose: () => onRewardClaimed?.()
    });
  }));
}
