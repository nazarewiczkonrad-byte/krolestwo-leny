/**
 * Królestwo Leny MAX — 10 Misji Dziennych, 3 Skrzynie Dnia, Skrzynie Wysp i Album 40 Odznak
 * Krok 4.3a | Czysty ES Module
 */

import {
  clamp,
  loadPetState,
  savePetState,
  loadSessions,
  calcLevelFromXp,
  getGameStars,
  getTotalStars
} from './storage.js';
import { ISLANDS, getGamesByIsland } from '../games/registry.js';
import { isCloudConfigured, syncPetState } from './cloud.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function getIslandStarsCount(pet, islandId) {
  return getGamesByIsland(islandId).reduce((sum, g) => sum + getGameStars(pet, g.id).total, 0);
}

// ============================================================================
// 1. 10 MISJI DZIENNYCH + 3 SKRZYNIE DNIA (Sekcja 8.3 planu v3.1)
// ============================================================================

export const DAILY_MISSIONS = Object.freeze([
  { id: 'm_round1',  ico: '🎮', title: 'Rozgrzewka: ukończ 1 rundę dziś',          target: 1,  xp: 15, emeralds: 10, get: (p) => p.daily.roundsToday || 0 },
  { id: 'm_round3',  ico: '⚡', title: 'Trzy fale: ukończ 3 rundy dziś',           target: 3,  xp: 25, emeralds: 15, get: (p) => p.daily.roundsToday || 0 },
  { id: 'm_round6',  ico: '🔥', title: 'Super seria: ukończ 6 rund dziś',          target: 6,  xp: 35, emeralds: 20, get: (p) => p.daily.roundsToday || 0 },
  { id: 'm_time10',  ico: '⏱️', title: '10 minut treningu oczu dziś',              target: 10, xp: 30, emeralds: 18, get: (p) => Math.floor((p.daily.playSec || 0) / 60) },
  { id: 'm_games2',  ico: '🗺️', title: 'Odkrywczyni: zagraj w 2 różne gry dziś',   target: 2,  xp: 25, emeralds: 15, get: (p) => (p.daily.gamesPlayedToday || []).length },
  { id: 'm_stars4',  ico: '⭐', title: 'Łowczyni gwiazdek: zdobądź 4⭐ dziś',      target: 4,  xp: 25, emeralds: 16, get: (p) => p.daily.starsEarnedToday || 0 },
  { id: 'm_acc80',   ico: '🎯', title: 'Sokoli wzrok: runda z celnością ≥80%',     target: 1,  xp: 30, emeralds: 18, get: (p) => p.daily.highAccRoundsToday || 0 },
  { id: 'm_fusion3', ico: '💫', title: 'Moc Fuzji: złap 3 obiekty Fuzji dziś',     target: 3,  xp: 30, emeralds: 20, get: (p) => p.daily.fusionCaughtToday || 0 },
  { id: 'm_break1',  ico: '🌿', title: 'Przerwa 20-20-20: daj oczom odpocząć!',    target: 1,  xp: 25, emeralds: 15, get: (p) => p.daily.breaksCompleted || 0 },
  { id: 'm_pet2',    ico: '💛', title: 'Przyjaciel: pogłaszcz lub nakarm 2 razy',  target: 2,  xp: 15, emeralds: 10, get: (p) => p.daily.petInteractionsToday || 0 }
]);

export const DAILY_CHESTS = Object.freeze([
  { id: 'bronze', ico: '🥉', name: 'Skrzynia 3/10',  need: 3,  emeralds: 40,  xp: 20 },
  { id: 'silver', ico: '🥈', name: 'Skrzynia 6/10',  need: 6,  emeralds: 80,  xp: 35 },
  { id: 'gold',   ico: '👑', name: 'Skrzynia 10/10', need: 10, emeralds: 150, xp: 60 }
]);

export const ISLAND_CHEST_TIERS = Object.freeze([
  { need: 15, emeralds: 45,  xp: 25, ico: '🎁' },
  { need: 40, emeralds: 95,  xp: 45, ico: '💎' },
  { need: 80, emeralds: 180, xp: 80, ico: '👑' }
]);

// ============================================================================
// 2. ALBUM 40 ODZNAK / OSIĄGNIĘĆ (Sekcja 8.3 planu v3.1)
// ============================================================================

export const BADGES_CATALOG = Object.freeze([
  // Rundy i wytrwałość (8)
  { id: 'b_r1',   ico: '🌱', name: 'Pierwszy Krok',       desc: 'Ukończ 1. rundę',                 check: (p) => p.totalRounds >= 1 },
  { id: 'b_r5',   ico: '🎮', name: 'Rozgrzewka',          desc: 'Ukończ 5 rund',                   check: (p) => p.totalRounds >= 5 },
  { id: 'b_r15',  ico: '⚡', name: 'Stały Trening',       desc: 'Ukończ 15 rund',                  check: (p) => p.totalRounds >= 15 },
  { id: 'b_r30',  ico: '🚀', name: 'Twarda Zawodniczka',  desc: 'Ukończ 30 rund',                  check: (p) => p.totalRounds >= 30 },
  { id: 'b_r60',  ico: '🌟', name: 'Weteranka Fuzji',     desc: 'Ukończ 60 rund',                  check: (p) => p.totalRounds >= 60 },
  { id: 'b_r120', ico: '🏆', name: 'Mistrzyni Stulecia',  desc: 'Ukończ 120 rund',                 check: (p) => p.totalRounds >= 120 },
  { id: 'b_t30',  ico: '⏱️', name: 'Pół Godziny Mocy',    desc: 'Łącznie 30 min gry',              check: (p) => p.totalPlaySec >= 1800 },
  { id: 'b_t180', ico: '⌛', name: '3 Godziny Super-Oczu',desc: 'Łącznie 180 min gry',             check: (p) => p.totalPlaySec >= 10800 },

  // Seria dni i higiena (6)
  { id: 'b_s3',   ico: '🔥', name: '3 Dni z Rzędu',       desc: 'Seria 3 dni',                     check: (p) => p.streakDays >= 3 },
  { id: 'b_s7',   ico: '🔥', name: 'Tydzień Mocy',        desc: 'Seria 7 dni',                     check: (p) => p.streakDays >= 7 },
  { id: 'b_s14',  ico: '🌋', name: '2 Tygodnie!',         desc: 'Seria 14 dni',                    check: (p) => p.streakDays >= 14 },
  { id: 'b_s30',  ico: '☀️', name: 'Miesiąc Bohaterki',   desc: 'Seria 30 dni',                    check: (p) => p.streakDays >= 30 },
  { id: 'b_br1',  ico: '🌿', name: 'Zdrowe Oczka',        desc: 'Wykonaj przerwę 20-20-20',        check: (p) => (p.daily.breaksCompleted || 0) >= 1 },
  { id: 'b_br3',  ico: '🌲', name: 'Mistrzyni Relaksu',   desc: '3 przerwy 20-20-20 w 1 dzień',    check: (p) => (p.daily.breaksCompleted || 0) >= 3 },

  // Poziomy XP Pupila (6)
  { id: 'b_l3',   ico: '🐾', name: 'Poziom 3',            desc: 'Osiągnij Poz. 3 Pupila',          check: (p) => p.level >= 3 },
  { id: 'b_l10',  ico: '🐶', name: 'Poziom 10',           desc: 'Osiągnij Poz. 10 Pupila',         check: (p) => p.level >= 10 },
  { id: 'b_l20',  ico: '🏰', name: 'Poziom 20',           desc: 'Osiągnij Poz. 20 Pupila',         check: (p) => p.level >= 20 },
  { id: 'b_l30',  ico: '👑', name: 'Poziom 30',           desc: 'Osiągnij Poz. 30 Pupila',         check: (p) => p.level >= 30 },
  { id: 'b_l40',  ico: '✨', name: 'Królowa Gwiazd',      desc: 'Osiągnij Poz. 40 Pupila',         check: (p) => p.level >= 40 },
  { id: 'b_l50',  ico: '🌈', name: 'Legenda Poz. 50',     desc: 'Maksymalny Poziom 50!',           check: (p) => p.level >= 50 },

  // Gwiazdki i Wyspy (8)
  { id: 'b_st5',  ico: '⭐', name: 'Pierwsze 5 Gwiazdek', desc: 'Zdobądź 5⭐ łącznie',             check: (p) => getTotalStars(p) >= 5 },
  { id: 'b_st25', ico: '⭐', name: 'Konstelacja 25⭐',    desc: 'Zdobądź 25⭐ łącznie',            check: (p) => getTotalStars(p) >= 25 },
  { id: 'b_st75', ico: '🌠', name: 'Deszcz Gwiazd 75⭐',  desc: 'Zdobądź 75⭐ łącznie',            check: (p) => getTotalStars(p) >= 75 },
  { id: 'b_st200',ico: '🌌', name: 'Galaktyka 200⭐',     desc: 'Zdobądź 200⭐ łącznie',           check: (p) => getTotalStars(p) >= 200 },
  { id: 'b_i1',   ico: '🌟', name: 'Bohaterka Wyspy 1',   desc: '15⭐ na Wyspie Śledzenia',        check: (p) => getIslandStarsCount(p, 1) >= 15 },
  { id: 'b_i2',   ico: '💎', name: 'Bohaterka Wyspy 2',   desc: '15⭐ na Wyspie Sakkad',           check: (p) => getIslandStarsCount(p, 2) >= 15 },
  { id: 'b_i3',   ico: '🎯', name: 'Bohaterka Wyspy 3',   desc: '15⭐ na Wyspie Precyzji',         check: (p) => getIslandStarsCount(p, 3) >= 15 },
  { id: 'b_i4',   ico: '🧩', name: 'Bohaterka Wyspy 4',   desc: '15⭐ na Wyspie Fuzji',            check: (p) => getIslandStarsCount(p, 4) >= 15 },

  // Celność, Combo i Fuzja (6)
  { id: 'b_acc85',ico: '🎯', name: 'Bystre Oko',          desc: 'Runda z celnością ≥85%',          check: (_p, s) => s.some((x) => (x.accuracyPct || 0) >= 85) },
  { id: 'b_acc95',ico: '🦅', name: 'Perfekcja 95%',       desc: 'Runda z celnością ≥95%',          check: (_p, s) => s.some((x) => (x.accuracyPct || 0) >= 95) },
  { id: 'b_nocol',ico: '🛡️', name: 'Bez Skazy',           desc: 'Runda ≥75% i 0 kolizji',          check: (_p, s) => s.some((x) => (x.accuracyPct || 0) >= 75 && (x.collisions || 0) === 0) },
  { id: 'b_cmb10',ico: '💥', name: 'Combo 10!',           desc: 'Osiągnij 10 trafień z rzędu',     check: (_p, s) => s.some((x) => (x.maxCombo || 0) >= 10) },
  { id: 'b_mast', ico: '👑', name: 'Mistrzowski Poziom',  desc: 'Zdobądź ⭐ na Poz. 6 lub wyżej',  check: (p) => Object.values(p.stars || {}).some((m) => [6,7,8,9,10].some((l) => (m[String(l)] || 0) >= 1)) },
  { id: 'b_fus10',ico: '💫', name: 'Mistrzyni Fuzji',     desc: 'Runda z 100% fuzji dwuocznej',    check: (_p, s) => s.some((x) => x.fusionCatchPct === 100) },

  // Królestwo i Kolekcja (6)
  { id: 'b_h2',   ico: '🏘️', name: 'Willa Leny',          desc: 'Rozbuduj Rezydencję na Poz. 2',   check: (p) => p.houseLevel >= 2 },
  { id: 'b_h3',   ico: '🏰', name: 'Zamek Leny',          desc: 'Rozbuduj Rezydencję na Poz. 3',   check: (p) => p.houseLevel >= 3 },
  { id: 'b_h4',   ico: '👑', name: 'Kryształowy Pałac',   desc: 'Rozbuduj Rezydencję na Poz. 4',   check: (p) => p.houseLevel >= 4 },
  { id: 'b_it8',  ico: '👗', name: 'Mała Stylistka',      desc: 'Posiadaj 8 elementów w Studio',   check: (p) => (p.ownedItems || []).length >= 8 },
  { id: 'b_it20', ico: '✨', name: 'Kolekcjonerka 20+',   desc: 'Posiadaj 20 elementów w Studio',  check: (p) => (p.ownedItems || []).length >= 20 },
  { id: 'b_ch3',  ico: '🎁', name: 'Królowa Misji',       desc: 'Otwórz Złotą Skrzynię 10/10',     check: (p) => (p.daily.chestsClaimed || []).includes('gold') }
]);

/**
 * Automatycznie dopisuje nowo zdobyte odznaki do petState (bez nadmiarowego zapisu).
 */
export function evaluateBadges(pet = loadPetState()) {
  const sessions = loadSessions();
  const owned = new Set(pet.badges || []);
  let added = 0;

  for (const b of BADGES_CATALOG) {
    if (owned.has(b.id)) continue;
    try {
      if (b.check(pet, sessions)) {
        owned.add(b.id);
        added += 1;
      }
    } catch {
      // ignoruj pojedynczy błąd sprawdzania
    }
  }

  if (added > 0) {
    pet.badges = [...owned];
    return savePetState(pet, true);
  }
  return pet;
}

/**
 * Liczy gotowe do odbioru nagrody (misje + skrzynie dnia + skrzynie wysp).
 */
export function countAvailableMissionRewards(pet = loadPetState()) {
  let ready = 0;
  const claimedM = pet.daily?.missionsClaimed || [];
  for (const m of DAILY_MISSIONS) {
    if (!claimedM.includes(m.id) && m.get(pet) >= m.target) ready += 1;
  }
  const claimedC = pet.daily?.chestsClaimed || [];
  for (const ch of DAILY_CHESTS) {
    if (!claimedC.includes(ch.id) && claimedM.length >= ch.need) ready += 1;
  }
  const claimedI = pet.islandChestsClaimed || [];
  for (const isl of ISLANDS) {
    const stars = getIslandStarsCount(pet, isl.id);
    for (const tier of ISLAND_CHEST_TIERS) {
      const key = `island${isl.id}_${tier.need}`;
      if (!claimedI.includes(key) && stars >= tier.need) ready += 1;
    }
  }
  return ready;
}

function syncCloudQuiet() {
  if (isCloudConfigured()) syncPetState().catch(() => {});
}

function ensureMissionStyles() {
  if (document.getElementById('kl-mis-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-mis-styles';
  style.textContent = `
    .kl-mis-sec { margin-top:12px; }
    .kl-mis-h { margin:0 0 8px; font-size:0.98rem; font-weight:800; color:#ffe39d; }
    .kl-mis-chests { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr)); gap:9px; margin-bottom:12px; }
    .kl-mis-chest { background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.14); border-radius:14px; padding:11px; text-align:center; display:flex; flex-direction:column; gap:5px; }
    .kl-mis-chest.ready { border-color:#ffd978; background:linear-gradient(155deg,rgba(68,54,20,.72),rgba(18,24,48,.92)); }
    .kl-mis-chest.done { border-color:rgba(102,224,158,.45); opacity:.8; }
    .kl-mis-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:9px; }
    .kl-mis-row { background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.13); border-radius:14px; padding:10px 12px; display:flex; flex-direction:column; gap:6px; }
    .kl-mis-row.ready { border-color:#ffd978; }
    .kl-mis-row.done { border-color:rgba(102,224,158,.4); opacity:.78; }
    .kl-mis-bar { width:100%; height:7px; border-radius:999px; background:rgba(255,255,255,.1); overflow:hidden; }
    .kl-mis-fill { height:100%; border-radius:999px; background:linear-gradient(90deg,#62d49a,#f5c65b); }
    .kl-bdg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,142px),1fr)); gap:8px; }
    .kl-bdg { background:rgba(10,16,34,.72); border:1.5px solid rgba(255,255,255,.1); border-radius:13px; padding:9px 8px; text-align:center; opacity:.5; }
    .kl-bdg.earned { opacity:1; border-color:rgba(246,206,114,.55); background:linear-gradient(160deg,rgba(54,44,20,.55),rgba(16,22,46,.9)); }
  `;
  document.head.appendChild(style);
}

/**
 * Renderuje zawartość zakładki „🎯 Misje & Odznaki” wewnątrz kontenera podanego przez core/pou.js.
 */
export function renderMissionsSection(hostEl, { onRewardClaimed, onMessage } = {}) {
  if (!hostEl) return;
  ensureMissionStyles();

  const pet = evaluateBadges(loadPetState());
  const claimedM = pet.daily?.missionsClaimed || [];
  const claimedC = pet.daily?.chestsClaimed || [];
  const claimedI = pet.islandChestsClaimed || [];
  const earnedBadges = new Set(pet.badges || []);

  const chestsHtml = DAILY_CHESTS.map((ch) => {
    const done = claimedC.includes(ch.id);
    const ready = !done && claimedM.length >= ch.need;
    return `
      <div class="kl-mis-chest ${done ? 'done' : (ready ? 'ready' : '')}">
        <div style="font-size:1.6rem;">${ch.ico}</div>
        <strong style="font-size:0.88rem;color:#ffe5a3;">${ch.name}</strong>
        <span style="font-size:0.78rem;color:#c5d2ef;">+${ch.emeralds} 💎 • +${ch.xp} XP</span>
        ${done
          ? '<span style="font-size:0.78rem;color:#8cf2ad;font-weight:800;">✓ Otwarta</span>'
          : (ready
              ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" data-claim-chest="${ch.id}">🎁 Otwórz!</button>`
              : `<span style="font-size:0.76rem;color:#9eb0d8;">${claimedM.length} / ${ch.need} misji</span>`)}
      </div>`;
  }).join('');

  const missionsHtml = DAILY_MISSIONS.map((m) => {
    const cur = Math.min(m.target, m.get(pet));
    const pct = Math.round(clamp((cur / m.target) * 100, 0, 100, 0));
    const done = claimedM.includes(m.id);
    const ready = !done && cur >= m.target;
    return `
      <div class="kl-mis-row ${done ? 'done' : (ready ? 'ready' : '')}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:0.86rem;color:#fff6df;">${m.ico} ${escapeHtml(m.title)}</strong>
          <span style="font-size:0.76rem;color:#ffe39d;white-space:nowrap;">+${m.emeralds}💎 +${m.xp}XP</span>
        </div>
        <div class="kl-mis-bar"><div class="kl-mis-fill" style="width:${pct}%;"></div></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.76rem;color:#b8c7ea;">
          <span>Postęp: ${cur} / ${m.target}</span>
          ${done
            ? '<span style="color:#8cf2ad;font-weight:800;">✓ Odebrano</span>'
            : (ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="padding:5px 10px;font-size:0.78rem;" data-claim-mis="${m.id}">🎁 Odbierz</button>` : '<span>W toku</span>')}
        </div>
      </div>`;
  }).join('');

  const islandChestsHtml = ISLANDS.map((isl) => {
    const stars = getIslandStarsCount(pet, isl.id);
    const btns = ISLAND_CHEST_TIERS.map((tier) => {
      const key = `island${isl.id}_${tier.need}`;
      const done = claimedI.includes(key);
      const ready = !done && stars >= tier.need;
      if (done) return `<span class="kl-pou-pill" style="opacity:.65;cursor:default;">✓ ${tier.need}⭐</span>`;
      if (ready) return `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="padding:5px 10px;font-size:0.78rem;" data-claim-isl="${key}">${tier.ico} ${tier.need}⭐ (+${tier.emeralds}💎)</button>`;
      return `<span class="kl-pou-pill" style="opacity:.55;cursor:default;">🔒 ${tier.need}⭐</span>`;
    }).join('');
    return `
      <div class="kl-mis-row">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:0.86rem;color:#ffe5a3;">${isl.icon} ${escapeHtml(isl.shortName)}</strong>
          <span style="font-size:0.8rem;color:#c9d6f2;">⭐ ${stars} / 180</span>
        </div>
        <div class="kl-pou-row">${btns}</div>
      </div>`;
  }).join('');

  const badgesHtml = BADGES_CATALOG.map((b) => {
    const has = earnedBadges.has(b.id);
    return `
      <div class="kl-bdg ${has ? 'earned' : ''}">
        <div style="font-size:1.45rem;">${b.ico}</div>
        <div style="font-size:0.78rem;font-weight:800;color:#fff4d8;margin-top:3px;">${escapeHtml(b.name)}</div>
        <div style="font-size:0.7rem;color:#b8c7ea;margin-top:2px;">${escapeHtml(b.desc)}</div>
      </div>`;
  }).join('');

  hostEl.innerHTML = `
    <div class="kl-mis-sec">
      <h4 class="kl-mis-h">🎁 3 Skrzynie Dnia (odebrane misje: ${claimedM.length} / 10)</h4>
      <div class="kl-mis-chests">${chestsHtml}</div>
    </div>
    <div class="kl-mis-sec">
      <h4 class="kl-mis-h">📋 10 Misji Dziennych</h4>
      <div class="kl-mis-list">${missionsHtml}</div>
    </div>
    <div class="kl-mis-sec">
      <h4 class="kl-mis-h">🏝️ Skrzynie Gwiazdek na 4 Wyspach (15⭐ / 40⭐ / 80⭐)</h4>
      <div class="kl-mis-list">${islandChestsHtml}</div>
    </div>
    <div class="kl-mis-sec">
      <h4 class="kl-mis-h">🏅 Album Odznak (${earnedBadges.size} / ${BADGES_CATALOG.length})</h4>
      <div class="kl-bdg-grid">${badgesHtml}</div>
    </div>`;

  // Odbieranie pojedynczej Misji Dziennej
  hostEl.querySelectorAll('[data-claim-mis]').forEach((b) => b.addEventListener('click', () => {
    const m = DAILY_MISSIONS.find((x) => x.id === b.dataset.claimMis);
    if (!m) return;
    const p = loadPetState();
    if (p.daily.missionsClaimed.includes(m.id) || m.get(p) < m.target) return;
    p.daily.missionsClaimed.push(m.id);
    p.emeralds += m.emeralds;
    p.xp += m.xp;
    p.level = calcLevelFromXp(p.xp);
    savePetState(p, true);
    syncCloudQuiet();
    onMessage?.(`🎁 Misja ukończona! +${m.emeralds} 💎 i +${m.xp} XP!`);
    onRewardClaimed?.('levelup');
  }));

  // Odbieranie Skrzyni Dnia (3/10, 6/10, 10/10)
  hostEl.querySelectorAll('[data-claim-chest]').forEach((b) => b.addEventListener('click', () => {
    const ch = DAILY_CHESTS.find((x) => x.id === b.dataset.claimChest);
    if (!ch) return;
    const p = loadPetState();
    if (p.daily.chestsClaimed.includes(ch.id) || p.daily.missionsClaimed.length < ch.need) return;
    p.daily.chestsClaimed.push(ch.id);
    p.emeralds += ch.emeralds;
    p.xp += ch.xp;
    p.level = calcLevelFromXp(p.xp);
    savePetState(p, true);
    syncCloudQuiet();
    onMessage?.(`🎉 Otwarto ${ch.name}! +${ch.emeralds} 💎 i +${ch.xp} XP!`);
    onRewardClaimed?.('levelup');
  }));

  // Odbieranie Skrzyni Gwiazdek Wyspy
  hostEl.querySelectorAll('[data-claim-isl]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.claimIsl;
    const match = /^island(\d)_(\d+)$/.exec(key || '');
    if (!match) return;
    const islId = Number(match[1]);
    const need = Number(match[2]);
    const tier = ISLAND_CHEST_TIERS.find((t) => t.need === need);
    if (!tier) return;
    const p = loadPetState();
    if (p.islandChestsClaimed.includes(key) || getIslandStarsCount(p, islId) < need) return;
    p.islandChestsClaimed.push(key);
    p.emeralds += tier.emeralds;
    p.xp += tier.xp;
    p.level = calcLevelFromXp(p.xp);
    savePetState(p, true);
    syncCloudQuiet();
    onMessage?.(`🏝️ Otwarto Skrzynię Wyspy ${islId} (${need}⭐): +${tier.emeralds} 💎 i +${tier.xp} XP!`);
    onRewardClaimed?.('levelup');
  }));
}
