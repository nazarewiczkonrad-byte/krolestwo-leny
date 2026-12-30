/**
 * Królestwo Leny v12.1 — Czysta Logika Ekonomii „Brawl-Like” (oddzielona od DOM!)
 * Gotowa pod przyszły natywny silnik | Skalowanie Karnetu 30 progów, Monety, Emeraldy, Codzienne Wygrane
 */

import { clamp } from './storage_base.js';

export const SEASON_MAX_TIER = 30;
export const SEASON_TAIL_STEP_XP = 600;

// Skalowanie progów XP Karnetu Sezonowego 1:1 jak Brawl Pass (szybki start -> wyższe progi)
export const SEASON_XP_CURVE = Object.freeze([
  100, 140, 180, 220, 260,
  300, 340, 380, 420, 460,
  500, 540, 580, 620, 660,
  700, 720, 740, 760, 780,
  800, 820, 840, 860, 880,
  900, 920, 940, 960, 1000
]);

// 3 Codzienne Wygrane nad przyciskiem GRAJ (1:1 jak w Brawl Stars!)
export const DAILY_WIN_REWARDS = Object.freeze([
  { win: 1, coins: 45,  seasonXp: 40, shards: 1, drop: false, label: '+45 Monet • +40 XP' },
  { win: 2, coins: 75,  seasonXp: 60, shards: 2, drop: false, label: '+75 Monet • +2 Odłamki' },
  { win: 3, coins: 110, seasonXp: 90, shards: 0, drop: true,  label: '3D DROP + 110 Monet!' }
]);

// Koszt podnoszenia Poziomu Mocy Bohaterów i Pomocników (Moc 1 -> 11) w Monetach (Faza 3)
export const POWER_UPGRADE_COSTS = Object.freeze({
  1: 40, 2: 75, 3: 120, 4: 180, 5: 260,
  6: 360, 7: 480, 8: 620, 9: 800, 10: 1050
});

export function getSeasonTierXpNeeded(tierLvl) {
  const idx = Math.round(clamp(tierLvl, 1, SEASON_MAX_TIER, 1)) - 1;
  return SEASON_XP_CURVE[idx] || 500;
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
    xp,
    tier,
    maxTier: SEASON_MAX_TIER,
    inTierXp,
    neededXp,
    pct,
    claimed: [...claimedSet],
    unclaimedCount: unclaimedTiers + tailReady,
    tailReady,
    tailClaimed: cleanTailClaimed
  };
}

export function calcRoundEconomyRewards({ hits = 0, fusionHits = 0, starsEarned = 0, lowAttention = false } = {}) {
  const h = Math.max(0, Math.floor(Number(hits) || 0));
  const f = Math.max(0, Math.floor(Number(fusionHits) || 0));
  const st = Math.round(clamp(starsEarned, 0, 3, 0));
  if (lowAttention) {
    return { xpGain: 12, coinGain: 15, emeraldGain: 2, seasonXpGain: 20 };
  }
  return {
    xpGain: 24 + Math.min(30, Math.floor(h * 0.6)) + f * 4 + st * 4,
    coinGain: 30 + st * 15 + Math.min(25, f * 4),
    emeraldGain: 3 + st * 2 + Math.min(5, Math.floor(f / 2)),
    seasonXpGain: 45 + st * 15 + Math.min(20, f * 3)
  };
}

export function getUpgradeCostForPower(currentPower) {
  const p = Math.round(clamp(currentPower, 1, 11, 1));
  return p >= 11 ? null : (POWER_UPGRADE_COSTS[p] || 100);
}
