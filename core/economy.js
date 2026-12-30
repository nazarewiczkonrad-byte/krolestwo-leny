/**
 * Królestwo Leny v12.1 — Czysta Logika Ekonomii „Brawl-like” (bez zależności DOM!)
 * Gotowa do przeniesienia na przyszły natywny silnik (Godot / Unity / Capacitor)
 * Waluty: 💎 Emeraldy, 🪙 Monety, 🎟️ XP Karnetu, ⭐ Odłamki Dropu + Codzienne Wygrane 1/2/3
 */

export const SEASON_MAX_TIER = 30;
export const SEASON_TAIL_XP = 650;
export const DAILY_WINS_TARGET = 3;

// Skalowanie progów XP Karnetu 1..30 (szybki start 100→260, potem płynny wzrost jak w Brawl Pass!)
export const SEASON_TIER_XP = Object.freeze([
  100, 140, 180, 220, 260,
  300, 340, 380, 420, 460,
  500, 540, 580, 620, 660,
  700, 720, 740, 760, 780,
  800, 820, 840, 860, 880,
  900, 920, 940, 960, 1000
]);

// Koszty ulepszenia Poziomu Mocy Bohaterów i Pomocników (Poz. 1 -> 11, w 🪙 Monetach)
export const POWER_LEVEL_COSTS = Object.freeze([
  0, 60, 100, 160, 240, 350, 500, 700, 950, 1250, 1600
]);

export function getPowerUpgradeCost(currentPower) {
  const p = Math.max(1, Math.min(11, Math.floor(Number(currentPower) || 1)));
  return p >= 11 ? null : POWER_LEVEL_COSTS[p];
}

// 30-Poziomowy Karnet Sezonowy (🪙 Monety + 💎 Emeraldy + 🌟 Dropy + ❄️ Tarcze + Ramka + Tytuł)
export const SEASON_TIERS = Object.freeze([
  { lvl: 1,  ico: 'coin',  label: '+100 Monet',          coins: 100 },
  { lvl: 2,  ico: 'gem',   label: '+15 Emeraldów',       emeralds: 15 },
  { lvl: 3,  ico: 'coin',  label: '+140 Monet',          coins: 140 },
  { lvl: 4,  ico: 'star',  label: '+2 Odłamki Dropu',    shards: 2 },
  { lvl: 5,  ico: 'drop',  label: 'Gwiezdny Drop!',      drop: true, dropLvl: 6, coins: 80 },
  { lvl: 6,  ico: 'coin',  label: '+160 Monet',          coins: 160 },
  { lvl: 7,  ico: 'water', label: '+3 Kropelki',         water: 3 },
  { lvl: 8,  ico: 'gem',   label: '+20 Emeraldów',       emeralds: 20 },
  { lvl: 9,  ico: 'coin',  label: '+200 Monet',          coins: 200 },
  { lvl: 10, ico: 'drop',  label: 'Drop + 25 Emerald.',  drop: true, dropLvl: 7, emeralds: 25 },
  { lvl: 11, ico: 'coin',  label: '+220 Monet',          coins: 220 },
  { lvl: 12, ico: 'heart', label: 'Tęczowa Babeczka',    treat: 'rainbow_cupcake' },
  { lvl: 13, ico: 'star',  label: '+3 Odłamki Dropu',    shards: 3 },
  { lvl: 14, ico: 'shield',label: 'Tarcza Serii ×1',     freeze: 1 },
  { lvl: 15, ico: 'drop',  label: 'Drop + 250 Monet!',   drop: true, dropLvl: 8, coins: 250 },
  { lvl: 16, ico: 'gem',   label: '+30 Emeraldów',       emeralds: 30 },
  { lvl: 17, ico: 'coin',  label: '+280 Monet',          coins: 280 },
  { lvl: 18, ico: 'water', label: '+4 Kropelki',         water: 4 },
  { lvl: 19, ico: 'star',  label: '+3 Odłamki Dropu',    shards: 3 },
  { lvl: 20, ico: 'card',  label: 'Drop + Ramka!',       drop: true, dropLvl: 8, unlockFrame: true, coins: 200 },
  { lvl: 21, ico: 'coin',  label: '+320 Monet',          coins: 320 },
  { lvl: 22, ico: 'gem',   label: '+35 Emeraldów',       emeralds: 35 },
  { lvl: 23, ico: 'potion',label: 'Gwiezdny Koktajl',    treat: 'star_cocktail' },
  { lvl: 24, ico: 'shield',label: 'Tarcza Serii ×1',     freeze: 1 },
  { lvl: 25, ico: 'drop',  label: 'Epicki Drop + 40💎',  drop: true, dropLvl: 9, emeralds: 40 },
  { lvl: 26, ico: 'coin',  label: '+380 Monet',          coins: 380 },
  { lvl: 27, ico: 'star',  label: '+4 Odłamki Dropu',    shards: 4 },
  { lvl: 28, ico: 'gem',   label: '+50 Emeraldów',       emeralds: 50 },
  { lvl: 29, ico: 'coin',  label: '+450 Monet',          coins: 450 },
  { lvl: 30, ico: 'crown', label: 'FINAŁ: Drop + Tytuł!',drop: true, dropLvl: 10, emeralds: 100, coins: 500, unlockTitle: true }
]);

// Codzienne Wygrane (1 / 2 / 3 wygrane dziennie jak w Brawl Stars nad GRAJ!)
export const DAILY_WIN_REWARDS = Object.freeze([
  { slot: 1, coins: 50,  seasonXp: 60,  shards: 1, emeralds: 0,  drop: false, label: '+50 Monet • +60 XP' },
  { slot: 2, coins: 80,  seasonXp: 90,  shards: 2, emeralds: 5,  drop: false, label: '+80 Monet • +5 💎 • +90 XP' },
  { slot: 3, coins: 120, seasonXp: 140, shards: 0, emeralds: 12, drop: true,  label: 'Gwiezdny Drop + 120 Monet + 12 💎!' }
]);

// Domyślny podział na Bohaterów (Lena, Tata...) i Pomocników (Piorun, Mruczek...) pod Fazę 3
export const DEFAULT_HEROES_STATE = Object.freeze({
  lena: { unlocked: true, power: 1, skin: 'base', trophies: 0 }
});

export const DEFAULT_HELPERS_STATE = Object.freeze({
  piorun:  { unlocked: true, power: 1, skin: 'base' },
  mruczek: { unlocked: true, power: 1, skin: 'base' }
});

export function getSeasonTierXpNeeded(tier1Based) {
  const idx = Math.max(0, Math.min(SEASON_TIER_XP.length - 1, Math.floor(Number(tier1Based) || 1) - 1));
  return SEASON_TIER_XP[idx];
}

export function getSeasonCumulativeXp(tier1Based) {
  const t = Math.max(0, Math.min(SEASON_MAX_TIER, Math.floor(Number(tier1Based) || 0)));
  let sum = 0;
  for (let i = 0; i < t; i += 1) sum += SEASON_TIER_XP[i];
  return sum;
}

/**
 * Wylicza stan skalowanego Karnetu Sezonowego (0..30 + powtarzalne Bonusowe Dropy po 30!).
 */
export function computeSeasonProgress(seasonPassRaw) {
  const sp = seasonPassRaw && typeof seasonPassRaw === 'object' ? seasonPassRaw : { xp: 0, claimed: [], tailClaimed: 0 };
  const xp = Math.max(0, Math.floor(Number(sp.xp) || 0));
  const claimed = Array.isArray(sp.claimed) ? sp.claimed : [];
  const tailClaimed = Math.max(0, Math.floor(Number(sp.tailClaimed) || 0));

  let rem = xp;
  let tier = 0;
  for (let i = 0; i < SEASON_MAX_TIER; i += 1) {
    const need = SEASON_TIER_XP[i];
    if (rem >= need) {
      rem -= need;
      tier = i + 1;
    } else {
      const unclaimedTiers = SEASON_TIERS.filter((x) => tier >= x.lvl && !claimed.includes(x.lvl)).length;
      return {
        xp, tier, maxTier: SEASON_MAX_TIER,
        inTierXp: rem, neededXp: need,
        pct: Math.round((rem / need) * 100),
        claimed, tailClaimed, tailAvailable: 0,
        unclaimedCount: unclaimedTiers
      };
    }
  }

  // Osiągnięto 30/30 — oblicz powtarzalne Bonusowe Dropy (Tail Rewards!)
  const totalTailEarned = Math.floor(rem / SEASON_TAIL_XP);
  const tailAvailable = Math.max(0, totalTailEarned - tailClaimed);
  const inTailXp = rem % SEASON_TAIL_XP;
  const unclaimedTiers = SEASON_TIERS.filter((x) => !claimed.includes(x.lvl)).length;
  return {
    xp, tier: SEASON_MAX_TIER, maxTier: SEASON_MAX_TIER,
    inTierXp: inTailXp, neededXp: SEASON_TAIL_XP,
    pct: Math.round((inTailXp / SEASON_TAIL_XP) * 100),
    claimed, tailClaimed, tailAvailable,
    unclaimedCount: unclaimedTiers + tailAvailable
  };
}

/**
 * Zbalansowane nagrody za 1 ukończoną rundę medyczną (Monety + Emeraldy + XP Karnetu + XP Konta).
 */
export function calcRoundRewards({ lowAttention = false, hits = 0, fusionHits = 0, starsEarned = 0 } = {}) {
  if (lowAttention) {
    return { xpGain: 12, coinsGain: 18, emeraldGain: 3, seasonXpGain: 20 };
  }
  const h = Math.max(0, Math.floor(Number(hits) || 0));
  const f = Math.max(0, Math.floor(Number(fusionHits) || 0));
  const s = Math.max(0, Math.min(3, Math.floor(Number(starsEarned) || 0)));
  return {
    xpGain: 24 + Math.min(30, Math.floor(h * 0.6)) + f * 4 + s * 4,
    coinsGain: 32 + s * 16 + Math.min(20, Math.floor(h * 0.5)) + f * 3,
    emeraldGain: 5 + s * 3 + Math.min(6, f),
    seasonXpGain: 45 + s * 18 + Math.min(20, f * 3)
  };
}
