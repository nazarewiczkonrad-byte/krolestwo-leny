/**
 * Królestwo Leny v14.0 — Czysta Logika Ekonomii „Brawl Stars 2026” (oddzielona od DOM!)
 * Długofalowy balans (miesiące gry): ⚡ Punkty Mocy + 🪙 Monety + 💎 Emeraldy
 * 🏆 Pucharki per postać (bez spadków, bez resetu, Prestiż 1000) | ☄️ Chaos Dropy | Karty Pokémon
 */

import { clamp } from './storage_base.js';

export const SEASON_MAX_TIER = 50;
export const SEASON_TAIL_STEP_XP = 1000;
export const PRESTIGE_TROPHIES = 1000;

// 50-progowa krzywa XP Karnetu Sezonowego (szybki start -> długi maraton)
export const SEASON_XP_CURVE = Object.freeze([
  100, 120, 140, 160, 180, 200, 230, 260, 290, 320,
  350, 380, 410, 440, 470, 500, 530, 560, 590, 620,
  650, 680, 710, 740, 770, 800, 820, 840, 860, 880,
  900, 920, 940, 960, 980, 1000, 1020, 1040, 1060, 1080,
  1100, 1120, 1140, 1160, 1180, 1200, 1250, 1300, 1350, 1400
]);

// 6 Codziennych Wygranych nad przyciskiem GRAJ (bez łatwych Chaos Dropów — te są na Alee/Karnecie!)
export const DAILY_WIN_REWARDS = Object.freeze([
  { win: 1, coins: 25, powerPoints: 10, seasonXp: 25,  shards: 0, drop: false, pack: 0, label: '+25 🪙 • +10 ⚡' },
  { win: 2, coins: 35, powerPoints: 0,  seasonXp: 40,  shards: 1, drop: false, pack: 0, label: '+35 🪙 • +40 XP' },
  { win: 3, coins: 40, powerPoints: 15, seasonXp: 35,  shards: 0, drop: true,  pack: 0, label: 'GWIEZDNY DROP!' },
  { win: 4, coins: 45, powerPoints: 15, seasonXp: 45,  shards: 1, drop: false, pack: 0, label: '+45 🪙 • +15 ⚡' },
  { win: 5, coins: 55, powerPoints: 20, seasonXp: 60,  shards: 1, drop: false, pack: 0, label: '+55 🪙 • +60 XP' },
  { win: 6, coins: 70, powerPoints: 25, seasonXp: 80,  shards: 0, drop: true,  pack: 0, label: 'DROP + 70 🪙!' }
]);

// Pełna krzywa ulepszeń Poziomu Mocy 1 -> 11 (1:1 jak Brawl Stars!)
export const POWER_UPGRADE_TABLE = Object.freeze({
  1:  { coins: 20,   pp: 20 },
  2:  { coins: 35,   pp: 30 },
  3:  { coins: 75,   pp: 50 },
  4:  { coins: 140,  pp: 80 },
  5:  { coins: 290,  pp: 130 },
  6:  { coins: 480,  pp: 210 },
  7:  { coins: 800,  pp: 340 },
  8:  { coins: 1250, pp: 550 },
  9:  { coins: 1875, pp: 890 },
  10: { coins: 2800, pp: 1440 }
});

// Wsteczna kompatybilność dla obecnego UI (zwraca koszt w Monetach)
export const POWER_UPGRADE_COSTS = Object.freeze({
  1: 20, 2: 35, 3: 75, 4: 140, 5: 290,
  6: 480, 7: 800, 8: 1250, 9: 1875, 10: 2800
});

// Ceny ulepszeń slotów na karcie postaci (Moc 5 / 9 / 11)
export const ABILITY_UNLOCK_COSTS = Object.freeze({
  gadget:    { minPower: 5,  coins: 500 },
  starPower: { minPower: 9,  coins: 1000 },
  hyperAura: { minPower: 11, coins: 2000 }
});

// Rangi Pucharkowe per postać (do 1000 = Prestiż)
export const TROPHY_RANKS = Object.freeze([
  { min: 0,    max: 49,   tier: 1,  label: 'BRĄZ I',     col: '#d97706' },
  { min: 50,   max: 119,  tier: 2,  label: 'BRĄZ II',    col: '#f59e0b' },
  { min: 120,  max: 219,  tier: 3,  label: 'SREBRO I',   col: '#94a3b8' },
  { min: 220,  max: 349,  tier: 4,  label: 'SREBRO II',  col: '#cbd5e1' },
  { min: 350,  max: 499,  tier: 5,  label: 'ZŁOTO I',    col: '#facc15' },
  { min: 500,  max: 679,  tier: 6,  label: 'ZŁOTO II',   col: '#fde047' },
  { min: 680,  max: 849,  tier: 7,  label: 'DIAMENT',    col: '#38bdf8' },
  { min: 850,  max: 999,  tier: 8,  label: 'MISTRZ',     col: '#c084fc' },
  { min: 1000, max: 9999, tier: 9,  label: 'PRESTIŻ',    col: '#ff6ad5' }
]);

// Rekordy postaci (zastąpiły Mastery — wygrane daną postacią!)
export const RECORD_MILESTONES = Object.freeze([
  { wins: 5,   coins: 60,  pp: 25,  drop: false, pack: 0, label: 'Brązowy Rekord' },
  { wins: 15,  coins: 120, pp: 60,  drop: true,  pack: 0, label: 'Srebrny Rekord' },
  { wins: 35,  coins: 220, pp: 110, drop: false, pack: 1, label: 'Złoty Rekord' },
  { wins: 70,  coins: 380, pp: 180, drop: false, pack: 0, chaos: true, label: 'Diamentowy Rekord' },
  { wins: 120, coins: 650, pp: 300, drop: false, pack: 2, emeralds: 40, label: 'Legenda Postaci' }
]);

// Kamienie milowe Alei Pucharów (0 -> 10 000 🏆, rozłożone na wiele miesięcy gry!)
export const TROPHY_ROAD_MILESTONES = Object.freeze([
  { trophies: 25,    world: 'Startowy Portal', coins: 60,   pp: 25,  emeralds: 0,  drop: false, chaos: false, pack: 0 },
  { trophies: 60,    world: 'Startowy Portal', coins: 0,    pp: 0,   emeralds: 0,  drop: true,  chaos: false, pack: 0 },
  { trophies: 120,   world: 'Startowy Portal', coins: 120,  pp: 50,  emeralds: 0,  drop: false, chaos: false, pack: 0 },
  { trophies: 200,   world: 'Startowy Portal', coins: 0,    pp: 0,   emeralds: 0,  drop: false, chaos: false, pack: 1 },
  { trophies: 300,   world: 'Tęczowy Las',     coins: 180,  pp: 80,  emeralds: 10, drop: false, chaos: false, pack: 0 },
  { trophies: 450,   world: 'Tęczowy Las',     coins: 0,    pp: 0,   emeralds: 0,  drop: true,  chaos: false, pack: 0 },
  { trophies: 600,   world: 'Tęczowy Las',     coins: 240,  pp: 110, emeralds: 0,  drop: false, chaos: false, pack: 0 },
  { trophies: 800,   world: 'Tęczowy Las',     coins: 0,    pp: 0,   emeralds: 0,  drop: false, chaos: true,  pack: 0 },
  { trophies: 1000,  world: 'Gwiezdna Zatoka', coins: 320,  pp: 140, emeralds: 20, drop: false, chaos: false, pack: 1 },
  { trophies: 1300,  world: 'Gwiezdna Zatoka', coins: 0,    pp: 0,   emeralds: 0,  drop: true,  chaos: false, pack: 0 },
  { trophies: 1600,  world: 'Gwiezdna Zatoka', coins: 400,  pp: 180, emeralds: 0,  drop: false, chaos: false, pack: 0 },
  { trophies: 2000,  world: 'Gwiezdna Zatoka', coins: 0,    pp: 0,   emeralds: 25, drop: false, chaos: true,  pack: 1 },
  { trophies: 2500,  world: 'Kraina Chmur',    coins: 500,  pp: 220, emeralds: 0,  drop: false, chaos: false, pack: 0 },
  { trophies: 3000,  world: 'Kraina Chmur',    coins: 0,    pp: 0,   emeralds: 0,  drop: false, chaos: true,  pack: 0 },
  { trophies: 3600,  world: 'Kraina Chmur',    coins: 650,  pp: 280, emeralds: 30, drop: false, chaos: false, pack: 1 },
  { trophies: 4200,  world: 'Kryształowy Szczyt', coins: 0, pp: 0,   emeralds: 0,  drop: true,  chaos: false, pack: 0 },
  { trophies: 5000,  world: 'Kryształowy Szczyt', coins: 850, pp: 360, emeralds: 40, drop: false, chaos: true, pack: 2 },
  { trophies: 6000,  world: 'Miasto Horyzontów', coins: 1000, pp: 420, emeralds: 0, drop: false, chaos: false, pack: 1 },
  { trophies: 7200,  world: 'Miasto Horyzontów', coins: 0,  pp: 0,   emeralds: 50, drop: false, chaos: true,  pack: 0 },
  { trophies: 8500,  world: 'Miasto Horyzontów', coins: 1250, pp: 520, emeralds: 0, drop: false, chaos: false, pack: 2 },
  { trophies: 10000, world: 'Pałac Legend',    coins: 2000, pp: 800, emeralds: 100, drop: false, chaos: true, pack: 3 }
]);

// Szanse rzadkości (1:1 jak Brawl Stars 2026 — trudne, emocjonujące!)
export const STAR_DROP_ODDS = Object.freeze([
  { id: 'rare',       label: 'RZADKI',        weight: 50, col: '#4ade80' },
  { id: 'super_rare', label: 'BARDZO RZADKI', weight: 28, col: '#38bdf8' },
  { id: 'epic',       label: 'EPICKI',        weight: 15, col: '#c084fc' },
  { id: 'mythic',     label: 'MITYCZNY',      weight: 5,  col: '#fb7185' },
  { id: 'legendary',  label: 'LEGENDARNY',    weight: 2,  col: '#ffe84d' }
]);

export const CHAOS_DROP_ODDS = Object.freeze([
  { id: 'super_rare', label: 'BARDZO RZADKI', weight: 42, col: '#38bdf8' },
  { id: 'epic',       label: 'EPICKI',        weight: 32, col: '#c084fc' },
  { id: 'mythic',     label: 'MITYCZNY',      weight: 16, col: '#fb7185' },
  { id: 'legendary',  label: 'LEGENDARNY',    weight: 8,  col: '#ffe84d' },
  { id: 'ultra',      label: 'ULTRA!',        weight: 2,  col: '#34d399' }
]);

export const CHAOS_SPLIT_ODDS = Object.freeze([
  { count: 1, weight: 70 },
  { count: 2, weight: 20 },
  { count: 4, weight: 8 },
  { count: 8, weight: 2 }
]);

// Szanse rzadkości Kart Pokémon w Boosterze (duplikaty -> +Monety i +Punkty Mocy!)
export const POKEMON_RARITY_ODDS = Object.freeze([
  { id: 'common',   label: 'ZWYKŁA',       weight: 62, dupCoins: 20,  dupPp: 10, col: '#94a3b8' },
  { id: 'holo',     label: 'HOLO',         weight: 25, dupCoins: 45,  dupPp: 20, col: '#38bdf8' },
  { id: 'ex_v',     label: 'V / ex',       weight: 10, dupCoins: 95,  dupPp: 45, col: '#c084fc' },
  { id: 'full_art', label: 'FULL ART',     weight: 2.4, dupCoins: 180, dupPp: 80, col: '#fb7185' },
  { id: 'ultra',    label: 'ZŁOTA LEGEND', weight: 0.6, dupCoins: 350, dupPp: 150, col: '#ffe84d' }
]);

export function getTrophyRank(trophies = 0) {
  const t = Math.max(0, Math.floor(Number(trophies) || 0));
  for (let i = TROPHY_RANKS.length - 1; i >= 0; i -= 1) {
    if (t >= TROPHY_RANKS[i].min) return TROPHY_RANKS[i];
  }
  return TROPHY_RANKS[0];
}

export function getNextTrophyRank(trophies = 0) {
  const cur = getTrophyRank(trophies);
  const idx = TROPHY_RANKS.findIndex((r) => r.tier === cur.tier);
  return idx >= 0 && idx < TROPHY_RANKS.length - 1 ? TROPHY_RANKS[idx + 1] : null;
}

export function getSeasonTierXpNeeded(tierLvl) {
  const idx = Math.round(clamp(tierLvl, 1, SEASON_MAX_TIER, 1)) - 1;
  return SEASON_XP_CURVE[idx] || 1000;
}

export function getSeasonCumulativeXp(tierLvl) {
  const t = Math.round(clamp(tierLvl, 0, SEASON_MAX_TIER, 0));
  let sum = 0;
  for (let i = 0; i < t; i += 1) sum += SEASON_XP_CURVE[i];
  return sum;
}

export function calcSeasonPassProgress(totalXp, claimed = [], tailClaimed = 0) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let rem = xp;
  let tier = 0;
  while (tier < SEASON_MAX_TIER) {
    const need = SEASON_XP_CURVE[tier];
    if (rem < need) break;
    rem -= need;
    tier += 1;
  }
  const atMax = tier >= SEASON_MAX_TIER;
  const neededXp = atMax ? SEASON_TAIL_STEP_XP : SEASON_XP_CURVE[tier];
  const tailEarned = atMax ? Math.floor(rem / SEASON_TAIL_STEP_XP) : 0;
  const cleanTailClaimed = Math.max(0, Math.floor(Number(tailClaimed) || 0));
  const tailReady = Math.max(0, tailEarned - cleanTailClaimed);
  const inTierXp = atMax ? (rem % SEASON_TAIL_STEP_XP) : rem;
  const pct = Math.min(100, Math.round((inTierXp / Math.max(1, neededXp)) * 100));
  const claimedSet = new Set(Array.isArray(claimed) ? claimed : []);
  let unclaimedTiers = 0;
  for (let lvl = 1; lvl <= tier; lvl += 1) {
    if (!claimedSet.has(lvl)) unclaimedTiers += 1;
  }
  return {
    xp, tier, maxTier: SEASON_MAX_TIER, inTierXp, neededXp, pct,
    claimed: [...claimedSet], unclaimedCount: unclaimedTiers + tailReady,
    tailReady, tailClaimed: cleanTailClaimed
  };
}

/**
 * Uczciwe, powolne nagrody po zakończonej rundzie (żeby gry starczyło na długie miesiące!)
 * Pucharki nigdy nie spadają, ale na Prestiż (1000 🏆) trzeba naprawdę pograć.
 */
export function calcRoundEconomyRewards({
  hits = 0, fusionHits = 0, starsEarned = 0, winStreakBefore = 0, lowAttention = false
} = {}) {
  const h = Math.max(0, Math.floor(Number(hits) || 0));
  const f = Math.max(0, Math.floor(Number(fusionHits) || 0));
  const st = Math.round(clamp(starsEarned, 0, 3, 0));
  const streak = Math.max(0, Math.floor(Number(winStreakBefore) || 0));

  if (lowAttention) {
    return {
      xpGain: 10,
      coinGain: 10,
      powerPointsGain: 4,
      emeraldGain: 1,
      seasonXpGain: 15,
      trophiesGain: 0,
      streakBonus: 0
    };
  }

  const baseTrophies = st >= 3 ? 8 : (st === 2 ? 6 : (st === 1 ? 4 : 2));
  // Bonus za serię wygranych jak w Brawl Stars (max +3 🏆 od 5 wygranych z rzędu)
  const streakBonus = streak >= 5 ? 3 : (streak >= 3 ? 2 : (streak >= 2 ? 1 : 0));

  return {
    xpGain: 18 + Math.min(20, Math.floor(h * 0.45)) + f * 3 + st * 4,
    coinGain: 18 + st * 8 + Math.min(12, f * 2),
    powerPointsGain: 8 + st * 4 + Math.min(8, f),
    emeraldGain: 1 + (st >= 3 ? 2 : (st === 2 ? 1 : 0)),
    seasonXpGain: 35 + st * 12 + Math.min(15, f * 2),
    trophiesGain: baseTrophies + streakBonus,
    streakBonus
  };
}

export function getUpgradeCostForPower(currentPower) {
  const p = Math.round(clamp(currentPower, 1, 11, 1));
  return p >= 11 ? null : (POWER_UPGRADE_COSTS[p] || 20);
}

export function getUpgradeRequirements(currentPower) {
  const p = Math.round(clamp(currentPower, 1, 11, 1));
  return p >= 11 ? null : (POWER_UPGRADE_TABLE[p] || { coins: 20, pp: 20 });
}

export function rollWeighted(table) {
  const total = table.reduce((acc, item) => acc + Number(item.weight || 0), 0);
  let r = Math.random() * Math.max(0.0001, total);
  for (let i = 0; i < table.length; i += 1) {
    r -= Number(table[i].weight || 0);
    if (r <= 0) return table[i];
  }
  return table[0];
}
