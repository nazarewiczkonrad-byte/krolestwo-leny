/**
 * Królestwo Leny v19.2 — Stan Świata „Brawl Stars 2026 × Karty Pokémon × Higiena Wzroku”
 * ZERO zmian SQL Supabase (całość serializowana w istniejącej kolumnie jsonb)
 * Obsługa progów stereo_rds (min ") oraz vergence (max Δ) + anti-farming w limicie czasu!
 */

import {
  STORAGE_LIMITS, STORAGE_KEYS, PL_KEYS, HIGHER_BETTER_PL_KEYS, WEEK_STICKERS, TRICK_IDS,
  PLANT_SPECIES, ROOM_DECOR_IDS, POSTCARD_IDS, clamp, getTodayKey,
  getCurrentSeasonKey, shiftDateKey, daysBetweenKeys, getMondayWeekKey,
  getWeekdayIndexMon0, safeGet, safeSet, cloneDeep, loadParentConfig
} from './storage_base.js';
import {
  SEASON_MAX_TIER, PRESTIGE_TROPHIES, DAILY_WIN_REWARDS, calcRoundEconomyRewards
} from './economy.js';

export const DROP_SHARDS_NEEDED = 7;
export const WIN_ACCURACY_MIN_PCT = 90;
export const MAX_DAILY_WINS = 6;

const MAGIC_TREAT_IDS = Object.freeze(['rainbow_cupcake', 'star_cocktail', 'golden_berry']);
const ELIXIR_IDS = Object.freeze(['star_aura', 'rainbow_hop', 'bubble_party', 'heart_glow', 'golden_spark', 'dream_cloud']);
const ROOM_THEMES = Object.freeze(['lavender', 'sakura', 'sky', 'mint', 'royal']);
const EVENT_KINDS = Object.freeze(['glasses', 'tape', 'visit', 'other']);
const PAIR_TRICK_IDS = Object.freeze(['duo_wave', 'pet_helper', 'high_paw', 'duo_dance', 'super_pose']);

function minPositive(a, b) {
  const na = Number(a); const nb = Number(b);
  const okA = Number.isFinite(na) && na > 0; const okB = Number.isFinite(nb) && nb > 0;
  return (okA && okB) ? Math.min(na, nb) : (okA ? na : (okB ? nb : null));
}

function maxPositive(a, b) {
  const na = Number(a); const nb = Number(b);
  const okA = Number.isFinite(na) && na > 0; const okB = Number.isFinite(nb) && nb > 0;
  return (okA && okB) ? Math.max(na, nb) : (okA ? na : (okB ? nb : null));
}

function createEmptyPlThresholds() { const out = {}; for (const k of PL_KEYS) out[k] = null; return out; }
function sanitizePlThresholds(raw) {
  const out = createEmptyPlThresholds();
  if (!raw || typeof raw !== 'object') return out;
  for (const k of PL_KEYS) { const v = Number(raw[k]); out[k] = Number.isFinite(v) && v > 0 ? Number(v.toFixed(2)) : null; }
  return out;
}
function sanitizeMagicTreats(raw) {
  const out = { rainbow_cupcake: 0, star_cocktail: 0, golden_berry: 0 };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of MAGIC_TREAT_IDS) out[k] = Math.max(0, Math.min(99, Math.floor(Number(raw[k]) || 0)));
  return out;
}
function sanitizeElixirs(raw) {
  const out = {};
  for (const k of ELIXIR_IDS) out[k] = Math.max(0, Math.min(99, Math.floor(Number(raw?.[k]) || 0)));
  return out;
}
function sanitizeSeasonPass(raw) {
  const key = getCurrentSeasonKey();
  if (!raw || typeof raw !== 'object' || raw.key !== key) return { key, xp: 0, claimed: [], tailClaimed: 0 };
  const claimed = Array.isArray(raw.claimed)
    ? [...new Set(raw.claimed.map((n) => Math.round(Number(n))).filter((n) => n >= 1 && n <= SEASON_MAX_TIER))]
    : [];
  return {
    key,
    xp: Math.max(0, Math.floor(Number(raw.xp) || 0)),
    claimed,
    tailClaimed: Math.max(0, Math.floor(Number(raw.tailClaimed) || 0))
  };
}
function sanitizeCharEntry(raw, id, defaultUnlocked = false) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const defSkin = `${id}_base`;
  const ownedSkins = Array.isArray(src.ownedSkins) && src.ownedSkins.length
    ? [...new Set(src.ownedSkins.map(String))]
    : [defSkin];
  if (!ownedSkins.includes(defSkin)) ownedSkins.unshift(defSkin);
  const trophies = Math.max(0, Math.floor(Number(src.trophies) || 0));
  const bestTrophies = Math.max(trophies, Math.floor(Number(src.bestTrophies) || 0));
  const prestige = Math.max(bestTrophies >= PRESTIGE_TROPHIES ? 1 : 0, Math.floor(Number(src.prestige) || 0));
  return {
    unlocked: Boolean(defaultUnlocked || src.unlocked),
    power: Math.round(clamp(src.power, 1, 11, 1)),
    skin: ownedSkins.includes(src.skin) ? src.skin : defSkin,
    ownedSkins,
    trophies,
    bestTrophies,
    winStreak: Math.max(0, Math.floor(Number(src.winStreak) || 0)),
    wins: Math.max(0, Math.floor(Number(src.wins) || 0)),
    prestige,
    gadget: Boolean(src.gadget),
    starPower: Boolean(src.starPower),
    hyperAura: Boolean(src.hyperAura)
  };
}
function sanitizeRoster(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawHeroes = src.heroes && typeof src.heroes === 'object' ? src.heroes : {};
  const heroes = {};
  for (const [id, val] of Object.entries(rawHeroes)) heroes[id] = sanitizeCharEntry(val, id, id === 'lena');
  if (!heroes.lena) heroes.lena = sanitizeCharEntry(null, 'lena', true);

  const rawHelpers = src.helpers && typeof src.helpers === 'object' ? src.helpers : {};
  const helpers = {};
  for (const [id, val] of Object.entries(rawHelpers)) {
    if (id === 'mruczek') continue;
    helpers[id] = sanitizeCharEntry(val, id, id === 'piorun');
  }
  if (!helpers.piorun) helpers.piorun = sanitizeCharEntry(null, 'piorun', true);

  const unlockedPairTricks = Array.isArray(src.unlockedPairTricks)
    ? [...new Set(src.unlockedPairTricks.filter((id) => PAIR_TRICK_IDS.includes(id)))]
    : ['duo_wave'];
  if (!unlockedPairTricks.includes('duo_wave')) unlockedPairTricks.unshift('duo_wave');

  const activePairTrick = typeof src.activePairTrick === 'string' && unlockedPairTricks.includes(src.activePairTrick)
    ? src.activePairTrick
    : unlockedPairTricks[0];

  return {
    activeHero: typeof src.activeHero === 'string' && heroes[src.activeHero]?.unlocked ? src.activeHero : 'lena',
    activeHelper: typeof src.activeHelper === 'string' && helpers[src.activeHelper]?.unlocked ? src.activeHelper : 'piorun',
    heroes, helpers, unlockedPairTricks, activePairTrick
  };
}
function mergeRosterBuckets(localBucket, remoteBucket, newerBucket) {
  const out = {};
  const ids = new Set([...Object.keys(localBucket || {}), ...Object.keys(remoteBucket || {})]);
  for (const id of ids) {
    const a = localBucket?.[id]; const b = remoteBucket?.[id];
    const pref = newerBucket?.[id] || b || a;
    if (!a && !b) continue;
    const ownedSkins = [...new Set([
      ...(Array.isArray(a?.ownedSkins) ? a.ownedSkins : []),
      ...(Array.isArray(b?.ownedSkins) ? b.ownedSkins : [])
    ])];
    const skin = (pref?.skin && ownedSkins.includes(pref.skin)) ? pref.skin : (ownedSkins[0] || `${id}_base`);
    const trophies = Math.max(Number(a?.trophies) || 0, Number(b?.trophies) || 0);
    const bestTrophies = Math.max(trophies, Number(a?.bestTrophies) || 0, Number(b?.bestTrophies) || 0);
    out[id] = sanitizeCharEntry({
      unlocked: Boolean(a?.unlocked || b?.unlocked),
      power: Math.max(Number(a?.power) || 1, Number(b?.power) || 1),
      skin, ownedSkins, trophies, bestTrophies,
      winStreak: Math.max(Number(a?.winStreak) || 0, Number(b?.winStreak) || 0),
      wins: Math.max(Number(a?.wins) || 0, Number(b?.wins) || 0),
      prestige: Math.max(Number(a?.prestige) || 0, Number(b?.prestige) || 0),
      gadget: Boolean(a?.gadget || b?.gadget),
      starPower: Boolean(a?.starPower || b?.starPower),
      hyperAura: Boolean(a?.hyperAura || b?.hyperAura)
    }, id);
  }
  return out;
}
function sanitizePokemonCards(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const owned = {};
  if (src.owned && typeof src.owned === 'object') {
    for (const [k, v] of Object.entries(src.owned)) {
      const cnt = Math.max(0, Math.min(99, Math.floor(Number(v) || 0)));
      if (k && cnt > 0) owned[String(k).slice(0, 48)] = cnt;
    }
  }
  return {
    owned,
    pinnedCardId: typeof src.pinnedCardId === 'string' && owned[src.pinnedCardId] ? src.pinnedCardId : null,
    unopenedPacks: Math.max(0, Math.min(30, Math.floor(Number(src.unopenedPacks) || 0))),
    totalPacksOpened: Math.max(0, Math.floor(Number(src.totalPacksOpened) || 0))
  };
}
function sanitizeQuests(raw) {
  const today = getTodayKey();
  const seasonKey = getCurrentSeasonKey();
  const wk = getMondayWeekKey();
  const src = raw && typeof raw === 'object' ? raw : {};
  const resetDaily = src.dailyDate !== today;
  const resetSeason = src.seasonKey !== seasonKey;
  const resetMega = src.megaWeekKey !== wk;
  const claimed = Array.isArray(src.claimed) ? [...new Set(src.claimed.map(String))].slice(-80) : [];
  const filteredClaimed = claimed.filter((id) => {
    if (resetDaily && id.startsWith('d_')) return false;
    if (resetMega && id.startsWith('m_')) return false;
    if (resetSeason && id.startsWith('s_')) return false;
    return true;
  });
  return {
    dailyDate: today, seasonKey, megaWeekKey: wk,
    claimed: filteredClaimed,
    rerolledIds: resetDaily ? [] : (Array.isArray(src.rerolledIds) ? [...new Set(src.rerolledIds.map(String))] : []),
    progress: src.progress && typeof src.progress === 'object' ? cloneDeep(src.progress) : {}
  };
}
function sanitizeShopDaily(raw) {
  const today = getTodayKey();
  if (!raw || typeof raw !== 'object' || raw.date !== today) return { date: today, bought: [] };
  return { date: today, bought: Array.isArray(raw.bought) ? [...new Set(raw.bought.map(String))].slice(0, 20) : [] };
}
function sanitizePendingChaosDrops(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((d) => d && typeof d === 'object' && d.id).map((d) => ({
    id: String(d.id).slice(0, 50),
    source: String(d.source || 'milestone').slice(0, 32),
    createdAt: Number(d.createdAt) || Date.now()
  })).slice(-8);
}
function sanitizePlayerCard(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const frames = Array.isArray(src.unlockedFrames) && src.unlockedFrames.length ? [...new Set(src.unlockedFrames.map(String))] : ['frame_blue', 'frame_gold'];
  const titles = Array.isArray(src.unlockedTitles) && src.unlockedTitles.length ? [...new Set(src.unlockedTitles.map(String))] : ['Odkrywczyni'];
  return {
    avatar: String(src.avatar || '🐾').slice(0, 24),
    frame: String(src.frame || 'frame_gold').slice(0, 32),
    title: String(src.title || 'Odkrywczyni').slice(0, 36),
    unlockedFrames: frames.slice(0, 24),
    unlockedTitles: titles.slice(0, 40)
  };
}
function sanitizeFamilyRivals(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (const [name, rec] of Object.entries(raw)) {
      const cleanName = String(name || '').trim().slice(0, 18);
      if (!cleanName || !rec || typeof rec !== 'object') continue;
      out[cleanName] = { lena: Math.max(0, Math.floor(Number(rec.lena) || 0)), rival: Math.max(0, Math.floor(Number(rec.rival) || 0)) };
    }
  }
  return out;
}
function sanitizeFamilyGoal(raw) {
  const wk = getMondayWeekKey();
  if (!raw || typeof raw !== 'object' || raw.weekKey !== wk) return { weekKey: wk, score: 0, target: 400, claimed: false };
  return { weekKey: wk, score: Math.max(0, Math.floor(Number(raw.score) || 0)), target: 400, claimed: Boolean(raw.claimed) };
}
function sanitizeWeeklyCalendar(raw) {
  const curWeek = getMondayWeekKey();
  if (!raw || typeof raw !== 'object' || raw.weekKey !== curWeek) return { weekKey: curWeek, days: [], chestClaimed: false };
  const days = Array.isArray(raw.days) ? [...new Set(raw.days.map((n) => Math.round(Number(n))).filter((n) => n >= 0 && n <= 6))].sort((a, b) => a - b) : [];
  return { weekKey: curWeek, days, chestClaimed: Boolean(raw.chestClaimed) };
}
function sanitizeFamilyCup(raw) {
  const curWeek = getMondayWeekKey();
  if (!raw || typeof raw !== 'object' || raw.weekKey !== curWeek) return { weekKey: curWeek, lenaWins: 0, parentWins: 0 };
  return { weekKey: curWeek, lenaWins: Math.max(0, Math.min(99, Math.floor(Number(raw.lenaWins) || 0))), parentWins: Math.max(0, Math.min(99, Math.floor(Number(raw.parentWins) || 0))) };
}
function sanitizeStickerAlbum(raw, weeklyCalendar = null) {
  const byDate = new Map();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const date = String(item.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      byDate.set(date, { date, ico: String(item.ico || '⭐').slice(0, 6), mode: item.mode === 'patch' ? 'patch' : 'dichoptic', holo: Boolean(item.holo) });
    }
  }
  if (weeklyCalendar?.weekKey && Array.isArray(weeklyCalendar.days)) {
    const today = getTodayKey();
    for (const dIdx of weeklyCalendar.days) {
      const date = shiftDateKey(weeklyCalendar.weekKey, dIdx);
      if (date && date <= today && !byDate.has(date)) byDate.set(date, { date, ico: WEEK_STICKERS[dIdx] || '⭐', mode: 'dichoptic', holo: dIdx === 4 || dIdx === 6 });
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-120);
}
function sanitizePendingDrops(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((d) => d && typeof d === 'object' && d.id).map((d) => ({
    id: String(d.id).slice(0, 50), level: Math.round(clamp(d.level, 1, 10, 5)),
    stars: Math.round(clamp(d.stars, 0, 3, 2)), isPlGame: Boolean(d.isPlGame),
    plLocks: Math.round(clamp(d.plLocks, 0, 5, 0)), therapyMode: d.therapyMode === 'patch' ? 'patch' : 'dichoptic',
    createdAt: Number(d.createdAt) || Date.now()
  })).slice(-10);
}
function sanitizeGardenPlant(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const species = PLANT_SPECIES.includes(src.species) ? src.species : PLANT_SPECIES[0];
  const blooms = Array.isArray(src.blooms) ? src.blooms.filter((b) => PLANT_SPECIES.includes(b)).slice(-40) : [];
  return { species, stage: Math.round(clamp(src.stage, 0, 3, 0)), waterDrops: Math.round(clamp(src.waterDrops, 0, 30, 1)), blooms };
}
function sanitizeRoomDecors(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const unlocked = Array.isArray(src.unlocked) && src.unlocked.length ? [...new Set(src.unlocked.filter((id) => ROOM_DECOR_IDS.includes(id)))] : ['decor_pillow'];
  if (!unlocked.includes('decor_pillow')) unlocked.push('decor_pillow');
  const rawPlaced = Array.isArray(src.placed) ? src.placed : [{ id: 'decor_pillow', room: 'sleep', xPct: 24, yPct: 68 }];
  const placed = []; const seen = new Set();
  for (const p of rawPlaced) {
    if (!p || !ROOM_DECOR_IDS.includes(p.id) || !unlocked.includes(p.id)) continue;
    const key = `${p.room || 'play'}:${p.id}`; if (seen.has(key)) continue; seen.add(key);
    placed.push({ id: p.id, room: ['kitchen', 'bath', 'sleep', 'play'].includes(p.room) ? p.room : 'play', xPct: Math.round(clamp(p.xPct, 10, 90, 24)), yPct: Math.round(clamp(p.yPct, 24, 78, 66)) });
  }
  return { unlocked, placed: placed.slice(0, 14) };
}
function sanitizePuzzlePostcard(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const completed = Array.isArray(src.completed) ? [...new Set(src.completed.filter((id) => POSTCARD_IDS.includes(id)))] : [];
  return { index: Math.max(0, Math.floor(Number(src.index) || 0)) % POSTCARD_IDS.length, tiles: Math.round(clamp(src.tiles, 0, 9, 0)), completed };
}
function sanitizeClinicalEvents(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(); const out = [];
  for (const ev of raw) {
    if (!ev || typeof ev !== 'object' || !ev.id || !ev.date || !ev.label) continue;
    const id = String(ev.id).slice(0, 60); if (seen.has(id)) continue; seen.add(id);
    out.push({ id, date: String(ev.date).slice(0, 10), label: String(ev.label).trim().slice(0, 80), kind: EVENT_KINDS.includes(ev.kind) ? ev.kind : 'other' });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(-40);
}
function createEmptyAdventures() { return { dichoptic: { completed: [], bonusClaimed: false }, patch: { completed: [], bonusClaimed: false } }; }
function sanitizeAdventures(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyAdventures();
  const cleanOne = (o) => ({ completed: Array.isArray(o?.completed) ? [...new Set(o.completed.map(String))] : [], bonusClaimed: Boolean(o?.bonusClaimed) });
  return { dichoptic: cleanOne(raw.dichoptic), patch: cleanOne(raw.patch) };
}

export function xpNeededForLevel(lvl) { return 85 + (Math.round(clamp(lvl, 1, STORAGE_LIMITS.MAX_PET_LEVEL, 1)) - 1) * 30; }
export function calcLevelFromXp(totalXp) {
  let rem = Math.max(0, Math.floor(Number(totalXp) || 0)); let lvl = 1;
  while (lvl < STORAGE_LIMITS.MAX_PET_LEVEL) { const need = xpNeededForLevel(lvl); if (rem < need) break; rem -= need; lvl += 1; }
  return lvl;
}
export function getXpProgress(totalXp) {
  let rem = Math.max(0, Math.floor(Number(totalXp) || 0)); let lvl = 1;
  while (lvl < STORAGE_LIMITS.MAX_PET_LEVEL) {
    const need = xpNeededForLevel(lvl);
    if (rem < need) return { level: lvl, currentXpInLevel: rem, neededForNext: need, pct: Math.round((rem / need) * 100), isMax: false };
    rem -= need; lvl += 1;
  }
  return { level: STORAGE_LIMITS.MAX_PET_LEVEL, currentXpInLevel: 1, neededForNext: 1, pct: 100, isMax: true };
}

function createEmptyDaily(dateKey = getTodayKey()) {
  return {
    date: dateKey, playSec: 0, patchPlaySec: 0, bonusLimitMin: 0, patchBonusLimitMin: 0,
    sinceBreakSec: 0, breaksCompleted: 0, roundsToday: 0, dichopticRoundsToday: 0, patchRoundsToday: 0,
    plRoundsToday: 0, patchActionRoundsToday: 0, gamesPlayedToday: [], fusionCaughtToday: 0,
    highAccRoundsToday: 0, starsEarnedToday: 0, petInteractionsToday: 0, fedToday: 0, washedToday: 0,
    sleptToday: 0, ballBouncesToday: 0, lowAttentionCountToday: 0, patchCheckPassedAt: 0,
    surpriseDoneToday: 0, dropsEarnedToday: 0, mysteryBoxReady: false, mysteryBoxOpened: false,
    winsToday: 0, winRewardsClaimed: [], questRerollsLeft: 1,
    adventures: createEmptyAdventures(), missionsClaimed: [], chestsClaimed: []
  };
}

export function createDefaultPetState() {
  const wk = getMondayWeekKey();
  return {
    id: 'corka_8', revision: 0, updatedAt: new Date().toISOString(),
    petName: 'Piorun', species: 'cat', furColor: 'cream', dayTimeTheme: 'sunset', roomTheme: 'lavender',
    xp: 0, level: 1, emeralds: 30, coins: 120, powerPoints: 40, houseLevel: 1, mood: 100,
    hunger: 82, hygiene: 90, energy: 92, chubbiness: 28, weightKg: 4, dirtSpots: 0, poopCount: 0,
    isSleeping: false, lastNeedsTickAt: Date.now(), freeAppleDate: null,
    magicTreats: { rainbow_cupcake: 0, star_cocktail: 0, golden_berry: 0 },
    elixirs: sanitizeElixirs(null), activeElixir: null, activeElixirUntil: 0,
    weeklyCalendar: sanitizeWeeklyCalendar(null), familyCup: sanitizeFamilyCup(null),
    familyRivals: {}, familyGoal: sanitizeFamilyGoal(null), stickerAlbum: [],
    pendingDrops: [], pendingChaosDrops: [], dropShards: 0, cardsOwned: [],
    pokemonCards: sanitizePokemonCards(null),
    trophyRoadClaimed: [], recordsClaimed: [],
    quests: sanitizeQuests(null), shopDaily: sanitizeShopDaily(null),
    dropPityCount: 0, dropLegendPity: 0, totalDropsOpened: 0,
    seasonPass: sanitizeSeasonPass(null), roster: sanitizeRoster(null), playerCard: sanitizePlayerCard(null),
    streakFreezes: 1, lastFreezeWeek: wk, streakSavedDate: '',
    bestBallStreak: 0, lastRecordEvent: null,
    unlockedTricks: ['spin'], gardenPlant: sanitizeGardenPlant(null),
    roomDecors: sanitizeRoomDecors(null), puzzlePostcard: sanitizePuzzlePostcard(null),
    streakDays: 0, lastPlayedDate: null, totalPlaySec: 0, totalRounds: 0,
    daily: createEmptyDaily(), stars: {}, bestScores: {},
    plBestThresholds: createEmptyPlThresholds(),
    plBestByDevice: { PC: createEmptyPlThresholds(), Dotyk: createEmptyPlThresholds() },
    clinicalEvents: [], islandChestsClaimed: [], claimedLevelRewards: [],
    ownedItems: ['species_cat', 'fur_cream', 'house_1', 'room_lavender'],
    equipped: { hat: null, wings: null, hand: null, aura: null, companion: null, garden: [] },
    badges: [], weeklyEyeTests: [], weeklyPatchEyeTests: []
  };
}

function sanitizeStarsMap(rawStars) {
  const out = {};
  if (!rawStars || typeof rawStars !== 'object') return out;
  for (const [gameId, lvlMap] of Object.entries(rawStars)) {
    if (!lvlMap || typeof lvlMap !== 'object') continue;
    out[gameId] = {};
    for (const [lvlKey, val] of Object.entries(lvlMap)) {
      const lvl = Math.round(clamp(lvlKey, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 0));
      if (lvl >= 1 && lvl <= 10) out[gameId][String(lvl)] = Math.round(clamp(val, 0, 3, 0));
    }
  }
  return out;
}

function sanitizePetState(raw) {
  const def = createDefaultPetState(); const src = raw && typeof raw === 'object' ? raw : def;
  const today = getTodayKey(); const curWeek = getMondayWeekKey();
  const xp = Math.max(0, Math.floor(Number(src.xp) || 0));
  const rawDaily = src.daily && typeof src.daily === 'object' ? src.daily : createEmptyDaily(today);

  const daily = rawDaily.date === today
    ? {
        ...createEmptyDaily(today), ...rawDaily, date: today,
        playSec: Math.max(0, Math.floor(Number(rawDaily.playSec) || 0)), patchPlaySec: Math.max(0, Math.floor(Number(rawDaily.patchPlaySec) || 0)),
        bonusLimitMin: Math.round(clamp(rawDaily.bonusLimitMin, 0, 60, 0)), patchBonusLimitMin: Math.round(clamp(rawDaily.patchBonusLimitMin, 0, 45, 0)),
        sinceBreakSec: Math.max(0, Math.floor(Number(rawDaily.sinceBreakSec) || 0)), breaksCompleted: Math.max(0, Math.floor(Number(rawDaily.breaksCompleted) || 0)),
        roundsToday: Math.max(0, Math.floor(Number(rawDaily.roundsToday) || 0)), dichopticRoundsToday: Math.max(0, Math.floor(Number(rawDaily.dichopticRoundsToday) || 0)),
        patchRoundsToday: Math.max(0, Math.floor(Number(rawDaily.patchRoundsToday) || 0)), plRoundsToday: Math.max(0, Math.floor(Number(rawDaily.plRoundsToday) || 0)),
        patchActionRoundsToday: Math.max(0, Math.floor(Number(rawDaily.patchActionRoundsToday) || 0)),
        gamesPlayedToday: Array.isArray(rawDaily.gamesPlayedToday) ? [...new Set(rawDaily.gamesPlayedToday)] : [],
        fusionCaughtToday: Math.max(0, Math.floor(Number(rawDaily.fusionCaughtToday) || 0)), highAccRoundsToday: Math.max(0, Math.floor(Number(rawDaily.highAccRoundsToday) || 0)),
        starsEarnedToday: Math.max(0, Math.floor(Number(rawDaily.starsEarnedToday) || 0)), petInteractionsToday: Math.max(0, Math.floor(Number(rawDaily.petInteractionsToday) || 0)),
        fedToday: Math.max(0, Math.floor(Number(rawDaily.fedToday) || 0)), washedToday: Math.max(0, Math.floor(Number(rawDaily.washedToday) || 0)),
        sleptToday: Math.max(0, Math.floor(Number(rawDaily.sleptToday) || 0)), ballBouncesToday: Math.max(0, Math.floor(Number(rawDaily.ballBouncesToday) || 0)),
        lowAttentionCountToday: Math.max(0, Math.floor(Number(rawDaily.lowAttentionCountToday) || 0)), patchCheckPassedAt: Math.max(0, Number(rawDaily.patchCheckPassedAt) || 0),
        surpriseDoneToday: Math.max(0, Math.floor(Number(rawDaily.surpriseDoneToday) || 0)), dropsEarnedToday: Math.max(0, Math.floor(Number(rawDaily.dropsEarnedToday) || 0)),
        mysteryBoxReady: Boolean(rawDaily.mysteryBoxReady), mysteryBoxOpened: Boolean(rawDaily.mysteryBoxOpened),
        winsToday: Math.round(clamp(rawDaily.winsToday ?? 0, 0, MAX_DAILY_WINS, 0)),
        winRewardsClaimed: Array.isArray(rawDaily.winRewardsClaimed) ? [...new Set(rawDaily.winRewardsClaimed.map((n) => Math.round(Number(n))).filter((n) => n >= 1 && n <= MAX_DAILY_WINS))] : [],
        questRerollsLeft: Math.round(clamp(rawDaily.questRerollsLeft ?? 1, 0, 3, 1)),
        adventures: sanitizeAdventures(rawDaily.adventures),
        missionsClaimed: Array.isArray(rawDaily.missionsClaimed) ? [...new Set(rawDaily.missionsClaimed)] : [],
        chestsClaimed: Array.isArray(rawDaily.chestsClaimed) ? [...new Set(rawDaily.chestsClaimed)] : []
      }
    : createEmptyDaily(today);

  const rawEq = src.equipped && typeof src.equipped === 'object' ? src.equipped : def.equipped;
  const rawPlDev = src.plBestByDevice && typeof src.plBestByDevice === 'object' ? src.plBestByDevice : {};
  const owned = Array.isArray(src.ownedItems) && src.ownedItems.length ? [...new Set(src.ownedItems)] : [...def.ownedItems];
  if (!owned.includes('room_lavender')) owned.push('room_lavender');

  const chubbiness = Math.round(clamp(src.chubbiness, 0, 100, 28));
  const weeklyCalendar = sanitizeWeeklyCalendar(src.weeklyCalendar);
  const tricks = Array.isArray(src.unlockedTricks) && src.unlockedTricks.length ? [...new Set(src.unlockedTricks.filter((t) => TRICK_IDS.includes(t)))] : ['spin'];
  if (!tricks.includes('spin')) tricks.unshift('spin');

  let streakFreezes = Math.round(clamp(src.streakFreezes ?? 1, 0, 3, 1));
  let lastFreezeWeek = typeof src.lastFreezeWeek === 'string' ? src.lastFreezeWeek : curWeek;
  if (lastFreezeWeek !== curWeek) { lastFreezeWeek = curWeek; if (streakFreezes < 1) streakFreezes = 1; }

  const coinsVal = src.coins === undefined || src.coins === null ? 120 : Math.max(0, Math.floor(Number(src.coins) || 0));
  const ppVal = src.powerPoints === undefined || src.powerPoints === null ? 40 : Math.max(0, Math.floor(Number(src.powerPoints) || 0));

  return {
    ...def, id: 'corka_8',
    revision: Math.max(0, Math.floor(Number(src.revision) || 0)),
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
    petName: String(src.petName || def.petName).trim().slice(0, 24) || def.petName,
    species: ['cat', 'bunny', 'fox', 'dragon'].includes(src.species) ? src.species : 'cat',
    furColor: String(src.furColor || 'cream').slice(0, 24),
    dayTimeTheme: ['sunset', 'day', 'night'].includes(src.dayTimeTheme) ? src.dayTimeTheme : 'sunset',
    roomTheme: ROOM_THEMES.includes(src.roomTheme) ? src.roomTheme : 'lavender',
    xp, level: calcLevelFromXp(xp),
    emeralds: Math.max(0, Math.floor(Number(src.emeralds) || 0)),
    coins: coinsVal,
    powerPoints: ppVal,
    houseLevel: Math.round(clamp(src.houseLevel, 1, 4, 1)), mood: Math.round(clamp(src.mood, 40, 100, 100)),
    hunger: Math.round(clamp(src.hunger, 25, 100, 82)), hygiene: Math.round(clamp(src.hygiene, 25, 100, 90)),
    energy: Math.round(clamp(src.energy, 25, 100, 92)), chubbiness,
    weightKg: Math.round(clamp(src.weightKg, 3, 15, Math.round(clamp(3 + (chubbiness - 15) / 12, 3, 12, 4)))),
    dirtSpots: Math.round(clamp(src.dirtSpots, 0, 4, 0)), poopCount: Math.round(clamp(src.poopCount, 0, 3, 0)),
    isSleeping: Boolean(src.isSleeping),
    lastNeedsTickAt: Number.isFinite(Number(src.lastNeedsTickAt)) && Number(src.lastNeedsTickAt) > 0 ? Number(src.lastNeedsTickAt) : Date.now(),
    freeAppleDate: typeof src.freeAppleDate === 'string' ? src.freeAppleDate : null,
    magicTreats: sanitizeMagicTreats(src.magicTreats),
    elixirs: sanitizeElixirs(src.elixirs),
    activeElixir: ELIXIR_IDS.includes(src.activeElixir) ? src.activeElixir : null,
    activeElixirUntil: Math.max(0, Number(src.activeElixirUntil) || 0),
    weeklyCalendar, familyCup: sanitizeFamilyCup(src.familyCup),
    familyRivals: sanitizeFamilyRivals(src.familyRivals),
    familyGoal: sanitizeFamilyGoal(src.familyGoal),
    stickerAlbum: sanitizeStickerAlbum(src.stickerAlbum, weeklyCalendar),
    pendingDrops: sanitizePendingDrops(src.pendingDrops),
    pendingChaosDrops: sanitizePendingChaosDrops(src.pendingChaosDrops),
    dropShards: Math.round(clamp(src.dropShards, 0, DROP_SHARDS_NEEDED - 1, 0)),
    cardsOwned: Array.isArray(src.cardsOwned) ? [...new Set(src.cardsOwned.map((c) => String(c || '').slice(0, 40)).filter(Boolean))].slice(0, 60) : [],
    pokemonCards: sanitizePokemonCards(src.pokemonCards),
    trophyRoadClaimed: Array.isArray(src.trophyRoadClaimed) ? [...new Set(src.trophyRoadClaimed.map((n) => Math.round(Number(n))).filter((n) => n > 0))] : [],
    recordsClaimed: Array.isArray(src.recordsClaimed) ? [...new Set(src.recordsClaimed.map(String))] : [],
    quests: sanitizeQuests(src.quests),
    shopDaily: sanitizeShopDaily(src.shopDaily),
    dropPityCount: Math.max(0, Math.min(30, Math.floor(Number(src.dropPityCount) || 0))),
    dropLegendPity: Math.max(0, Math.min(30, Math.floor(Number(src.dropLegendPity) || 0))),
    totalDropsOpened: Math.max(0, Math.floor(Number(src.totalDropsOpened) || 0)),
    seasonPass: sanitizeSeasonPass(src.seasonPass),
    roster: sanitizeRoster(src.roster),
    playerCard: sanitizePlayerCard(src.playerCard),
    streakFreezes, lastFreezeWeek,
    streakSavedDate: typeof src.streakSavedDate === 'string' ? src.streakSavedDate : '',
    bestBallStreak: Math.max(0, Math.floor(Number(src.bestBallStreak) || 0)),
    lastRecordEvent: src.lastRecordEvent && typeof src.lastRecordEvent === 'object' ? { gameName: String(src.lastRecordEvent.gameName || '').slice(0, 32), date: String(src.lastRecordEvent.date || '').slice(0, 10) } : null,
    unlockedTricks: tricks, gardenPlant: sanitizeGardenPlant(src.gardenPlant),
    roomDecors: sanitizeRoomDecors(src.roomDecors), puzzlePostcard: sanitizePuzzlePostcard(src.puzzlePostcard),
    streakDays: Math.max(0, Math.floor(Number(src.streakDays) || 0)),
    lastPlayedDate: typeof src.lastPlayedDate === 'string' ? src.lastPlayedDate : null,
    totalPlaySec: Math.max(0, Math.floor(Number(src.totalPlaySec) || 0)), totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    daily, stars: sanitizeStarsMap(src.stars),
    bestScores: src.bestScores && typeof src.bestScores === 'object' ? cloneDeep(src.bestScores) : {},
    plBestThresholds: sanitizePlThresholds(src.plBestThresholds),
    plBestByDevice: { PC: sanitizePlThresholds(rawPlDev.PC), Dotyk: sanitizePlThresholds(rawPlDev.Dotyk) },
    clinicalEvents: sanitizeClinicalEvents(src.clinicalEvents),
    islandChestsClaimed: Array.isArray(src.islandChestsClaimed) ? [...new Set(src.islandChestsClaimed)] : [],
    claimedLevelRewards: Array.isArray(src.claimedLevelRewards) ? [...new Set(src.claimedLevelRewards)] : [],
    ownedItems: owned,
    equipped: { hat: rawEq.hat || null, wings: rawEq.wings || null, hand: rawEq.hand || null, aura: rawEq.aura || null, companion: rawEq.companion || null, garden: Array.isArray(rawEq.garden) ? [...new Set(rawEq.garden)] : [] },
    badges: Array.isArray(src.badges) ? [...new Set(src.badges)] : [],
    weeklyEyeTests: Array.isArray(src.weeklyEyeTests) ? src.weeklyEyeTests.slice(-30) : [],
    weeklyPatchEyeTests: Array.isArray(src.weeklyPatchEyeTests) ? src.weeklyPatchEyeTests.slice(-30) : []
  };
}

export function loadPetState() { return sanitizePetState(safeGet(STORAGE_KEYS.PET_STATE, null)); }
export function savePetState(nextState, bumpRevision = true) {
  const clean = sanitizePetState(nextState); if (bumpRevision) clean.revision += 1;
  clean.updatedAt = new Date().toISOString(); safeSet(STORAGE_KEYS.PET_STATE, clean); return clean;
}

export function getTotalTrophies(petState = loadPetState()) {
  const r = petState?.roster; if (!r) return 0;
  let sum = 0;
  for (const v of Object.values(r.heroes || {})) sum += Math.max(0, Math.floor(Number(v?.trophies) || 0));
  for (const v of Object.values(r.helpers || {})) sum += Math.max(0, Math.floor(Number(v?.trophies) || 0));
  return sum;
}

export function addCoins(amount = 0) {
  const add = Math.max(0, Math.round(Number(amount) || 0)); if (!add) return loadPetState();
  const state = loadPetState(); state.coins = (state.coins || 0) + add; return savePetState(state, true);
}
export function spendCoins(amount = 0) {
  const cost = Math.max(0, Math.round(Number(amount) || 0));
  const state = loadPetState(); if ((state.coins || 0) < cost) return { ok: false, pet: state };
  state.coins -= cost; return { ok: true, pet: savePetState(state, true) };
}
export function addPowerPoints(amount = 0) {
  const add = Math.max(0, Math.round(Number(amount) || 0)); if (!add) return loadPetState();
  const state = loadPetState(); state.powerPoints = (state.powerPoints || 0) + add; return savePetState(state, true);
}
export function spendPowerPoints(amount = 0) {
  const cost = Math.max(0, Math.round(Number(amount) || 0));
  const state = loadPetState(); if ((state.powerPoints || 0) < cost) return { ok: false, pet: state };
  state.powerPoints -= cost; return { ok: true, pet: savePetState(state, true) };
}
export function addChaosDrop(source = 'milestone') {
  const state = loadPetState(); if (state.pendingChaosDrops.length >= 8) return state;
  state.pendingChaosDrops.push({ id: `chs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, source: String(source || 'milestone').slice(0, 32), createdAt: Date.now() });
  return savePetState(state, true);
}
export function consumePendingChaosDrop(dropId = null) {
  const state = loadPetState(); if (!state.pendingChaosDrops.length) return null;
  const idx = dropId ? state.pendingChaosDrops.findIndex((d) => d.id === dropId) : 0;
  const [drop] = state.pendingChaosDrops.splice(idx >= 0 ? idx : 0, 1); savePetState(state, true); return drop || null;
}
export function addPokemonPack(count = 1) {
  const add = Math.max(0, Math.round(Number(count) || 0)); if (!add) return loadPetState();
  const state = loadPetState(); state.pokemonCards.unopenedPacks = Math.min(30, (state.pokemonCards.unopenedPacks || 0) + add); return savePetState(state, true);
}
export function grantPokemonCard(cardId) {
  const state = loadPetState(); const cleanId = String(cardId || '').slice(0, 48);
  if (!cleanId) return { pet: state, isNew: false, count: 0 };
  const prev = state.pokemonCards.owned[cleanId] || 0; state.pokemonCards.owned[cleanId] = prev + 1;
  return { pet: savePetState(state, true), isNew: prev === 0, count: prev + 1 };
}
export function setPinnedPokemonCard(cardId) {
  const state = loadPetState(); if (cardId && !state.pokemonCards.owned[cardId]) return state;
  state.pokemonCards.pinnedCardId = cardId || null; return savePetState(state, true);
}

export function addDropShards(count = 1, meta = {}) {
  const state = loadPetState(); const add = Math.max(0, Math.round(Number(count) || 0));
  let totalShards = (state.dropShards || 0) + add; let dropsForged = 0; let forgedDrop = null;
  while (totalShards >= DROP_SHARDS_NEEDED && state.pendingDrops.length < 10) {
    totalShards -= DROP_SHARDS_NEEDED;
    forgedDrop = {
      id: `drp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      level: Math.round(clamp(meta.level, 1, 10, 5)), stars: Math.round(clamp(meta.stars, 0, 3, 2)),
      isPlGame: Boolean(meta.isPlGame), plLocks: Math.round(clamp(meta.plLocks, 0, 5, 0)),
      therapyMode: meta.therapyMode === 'patch' ? 'patch' : 'dichoptic', createdAt: Date.now()
    };
    state.pendingDrops.push(forgedDrop); dropsForged += 1;
  }
  state.dropShards = Math.min(DROP_SHARDS_NEEDED - 1, totalShards);
  const saved = savePetState(state, true);
  return { pet: saved, shardsAdded: add, shardsAfter: saved.dropShards, dropsForged, forgedDrop };
}

export function claimDailyWinReward(winIndex) {
  const wIdx = Math.round(Number(winIndex));
  const rw = DAILY_WIN_REWARDS.find((x) => x.win === wIdx); if (!rw) return null;
  const state = loadPetState();
  const wins = state.daily?.winsToday || 0;
  const claimed = state.daily?.winRewardsClaimed || [];
  if (wins < rw.win || claimed.includes(rw.win)) return null;
  state.daily.winRewardsClaimed.push(rw.win);
  state.coins = (state.coins || 0) + (rw.coins || 0);
  state.powerPoints = (state.powerPoints || 0) + (rw.powerPoints || 0);
  state.seasonPass.xp += (rw.seasonXp || 0);
  if (rw.pack) state.pokemonCards.unopenedPacks = Math.min(30, (state.pokemonCards.unopenedPacks || 0) + rw.pack);
  savePetState(state, true);
  const addSh = rw.drop ? DROP_SHARDS_NEEDED : (rw.shards || 0);
  const sh = addSh > 0 ? addDropShards(addSh, { level: 6, stars: 3 }) : { pet: loadPetState(), shardsAfter: state.dropShards, dropsForged: 0 };
  return { reward: rw, pet: sh.pet, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0 };
}

export function buyStreakFreeze(price = 180) {
  const state = loadPetState();
  if ((state.streakFreezes || 0) >= 3 || state.emeralds < price) return { ok: false, pet: state };
  state.emeralds -= price; state.streakFreezes += 1; return { ok: true, pet: savePetState(state, true) };
}
export function addSeasonXp(amount = 20) { const s = loadPetState(); s.seasonPass.xp += Math.max(0, Math.round(Number(amount) || 0)); return savePetState(s, true); }
export function recordFamilyGoalPoints(points = 0) { const pts = Math.max(0, Math.round(Number(points) || 0)); if (!pts) return loadPetState(); const s = loadPetState(); s.familyGoal.score += pts; return savePetState(s, true); }

export function mergePetStates(localRaw, remoteRaw) {
  const local = sanitizePetState(localRaw); const remote = sanitizePetState(remoteRaw);
  const newer = remote.revision > local.revision ? remote : local;
  const mergedStars = cloneDeep(local.stars);
  for (const [gId, lvlMap] of Object.entries(remote.stars)) {
    if (!mergedStars[gId]) mergedStars[gId] = {};
    for (const [lvl, st] of Object.entries(lvlMap)) mergedStars[gId][lvl] = Math.max(mergedStars[gId][lvl] || 0, st || 0);
  }
  const mergedBest = cloneDeep(local.bestScores);
  for (const [gId, rec] of Object.entries(remote.bestScores)) {
    const prev = mergedBest[gId];
    mergedBest[gId] = !prev ? cloneDeep(rec) : { score: Math.max(prev.score || 0, rec.score || 0), accuracyPct: Math.max(prev.accuracyPct || 0, rec.accuracyPct || 0), maxCombo: Math.max(prev.maxCombo || 0, rec.maxCombo || 0), bestRtMs: prev.bestRtMs && rec.bestRtMs ? Math.min(prev.bestRtMs, rec.bestRtMs) : (prev.bestRtMs || rec.bestRtMs || null) };
  }
  const mergePl = (a, b) => {
    const out = createEmptyPlThresholds();
    for (const k of PL_KEYS) {
      out[k] = HIGHER_BETTER_PL_KEYS.has(k) ? maxPositive(a?.[k], b?.[k]) : minPositive(a?.[k], b?.[k]);
    }
    return out;
  };
  const mergeAdv = (a, b) => ({ dichoptic: { completed: [...new Set([...(a?.dichoptic?.completed || []), ...(b?.dichoptic?.completed || [])])], bonusClaimed: Boolean(a?.dichoptic?.bonusClaimed || b?.dichoptic?.bonusClaimed) }, patch: { completed: [...new Set([...(a?.patch?.completed || []), ...(b?.patch?.completed || [])])], bonusClaimed: Boolean(a?.patch?.bonusClaimed || b?.patch?.bonusClaimed) } });
  const curWeek = getMondayWeekKey();
  const weeklyCalendar = (local.weeklyCalendar.weekKey === curWeek && remote.weeklyCalendar.weekKey === curWeek)
    ? { weekKey: curWeek, days: [...new Set([...local.weeklyCalendar.days, ...remote.weeklyCalendar.days])].sort((a, b) => a - b), chestClaimed: Boolean(local.weeklyCalendar.chestClaimed || remote.weeklyCalendar.chestClaimed) } : newer.weeklyCalendar;
  const familyCup = (local.familyCup.weekKey === curWeek && remote.familyCup.weekKey === curWeek)
    ? { weekKey: curWeek, lenaWins: Math.max(local.familyCup.lenaWins, remote.familyCup.lenaWins), parentWins: Math.max(local.familyCup.parentWins, remote.familyCup.parentWins) } : newer.familyCup;
  const familyGoal = (local.familyGoal.weekKey === curWeek && remote.familyGoal.weekKey === curWeek)
    ? { weekKey: curWeek, score: Math.max(local.familyGoal.score, remote.familyGoal.score), target: 400, claimed: Boolean(local.familyGoal.claimed || remote.familyGoal.claimed) } : newer.familyGoal;
  const seasonKey = getCurrentSeasonKey();
  const seasonPass = (local.seasonPass.key === seasonKey && remote.seasonPass.key === seasonKey)
    ? { key: seasonKey, xp: Math.max(local.seasonPass.xp, remote.seasonPass.xp), claimed: [...new Set([...local.seasonPass.claimed, ...remote.seasonPass.claimed])], tailClaimed: Math.max(local.seasonPass.tailClaimed || 0, remote.seasonPass.tailClaimed || 0) } : newer.seasonPass;

  const mergedRoster = sanitizeRoster({
    activeHero: newer.roster.activeHero, activeHelper: newer.roster.activeHelper,
    heroes: mergeRosterBuckets(local.roster.heroes, remote.roster.heroes, newer.roster.heroes),
    helpers: mergeRosterBuckets(local.roster.helpers, remote.roster.helpers, newer.roster.helpers),
    unlockedPairTricks: [...new Set([...(local.roster.unlockedPairTricks || []), ...(remote.roster.unlockedPairTricks || [])])],
    activePairTrick: newer.roster.activePairTrick
  });
  const mergedPokeOwned = { ...(local.pokemonCards?.owned || {}) };
  for (const [k, v] of Object.entries(remote.pokemonCards?.owned || {})) mergedPokeOwned[k] = Math.max(mergedPokeOwned[k] || 0, Number(v) || 0);
  const mergedPokemonCards = sanitizePokemonCards({
    owned: mergedPokeOwned, pinnedCardId: newer.pokemonCards?.pinnedCardId,
    unopenedPacks: Math.max(local.pokemonCards?.unopenedPacks || 0, remote.pokemonCards?.unopenedPacks || 0),
    totalPacksOpened: Math.max(local.pokemonCards?.totalPacksOpened || 0, remote.pokemonCards?.totalPacksOpened || 0)
  });

  const albumMap = new Map();
  [...local.stickerAlbum, ...remote.stickerAlbum].forEach((st) => { const prev = albumMap.get(st.date); albumMap.set(st.date, prev ? { ...prev, holo: Boolean(prev.holo || st.holo) } : st); });
  const maxXp = Math.max(local.xp, remote.xp); const today = getTodayKey();
  const daily = (local.daily.date === today && remote.daily.date === today)
    ? {
        ...newer.daily,
        playSec: Math.max(local.daily.playSec, remote.daily.playSec),
        patchPlaySec: Math.max(local.daily.patchPlaySec, remote.daily.patchPlaySec),
        roundsToday: Math.max(local.daily.roundsToday, remote.daily.roundsToday),
        winsToday: Math.min(MAX_DAILY_WINS, Math.max(local.daily.winsToday || 0, remote.daily.winsToday || 0)),
        winRewardsClaimed: [...new Set([...(local.daily.winRewardsClaimed || []), ...(remote.daily.winRewardsClaimed || [])])],
        gamesPlayedToday: [...new Set([...local.daily.gamesPlayedToday, ...remote.daily.gamesPlayedToday])],
        adventures: mergeAdv(local.daily.adventures, remote.daily.adventures),
        missionsClaimed: [...new Set([...local.daily.missionsClaimed, ...remote.daily.missionsClaimed])],
        chestsClaimed: [...new Set([...local.daily.chestsClaimed, ...remote.daily.chestsClaimed])]
      }
    : newer.daily;
  const mergeTests = (a, b) => { const map = new Map(); [...(a || []), ...(b || [])].forEach((t) => { if (t?.timestamp) map.set(t.timestamp, t); }); return [...map.values()].sort((x, y) => String(x.timestamp).localeCompare(String(y.timestamp))).slice(-30); };

  return sanitizePetState({
    ...newer, revision: Math.max(local.revision, remote.revision), xp: maxXp, level: calcLevelFromXp(maxXp),
    emeralds: Math.max(local.emeralds, remote.emeralds), coins: Math.max(local.coins || 0, remote.coins || 0), powerPoints: Math.max(local.powerPoints || 0, remote.powerPoints || 0),
    houseLevel: Math.max(local.houseLevel, remote.houseLevel), streakDays: Math.max(local.streakDays, remote.streakDays), streakFreezes: Math.max(local.streakFreezes, remote.streakFreezes),
    bestBallStreak: Math.max(local.bestBallStreak, remote.bestBallStreak), totalPlaySec: Math.max(local.totalPlaySec, remote.totalPlaySec), totalRounds: Math.max(local.totalRounds, remote.totalRounds),
    totalDropsOpened: Math.max(local.totalDropsOpened, remote.totalDropsOpened),
    cardsOwned: [...new Set([...local.cardsOwned, ...remote.cardsOwned])], pokemonCards: mergedPokemonCards,
    trophyRoadClaimed: [...new Set([...(local.trophyRoadClaimed || []), ...(remote.trophyRoadClaimed || [])])],
    recordsClaimed: [...new Set([...(local.recordsClaimed || []), ...(remote.recordsClaimed || [])])],
    unlockedTricks: [...new Set([...local.unlockedTricks, ...remote.unlockedTricks])], roster: mergedRoster,
    playerCard: { ...newer.playerCard, unlockedFrames: [...new Set([...local.playerCard.unlockedFrames, ...remote.playerCard.unlockedFrames])], unlockedTitles: [...new Set([...local.playerCard.unlockedTitles, ...remote.playerCard.unlockedTitles])] },
    seasonPass, familyGoal, weeklyCalendar, familyCup, stickerAlbum: sanitizeStickerAlbum([...albumMap.values()], weeklyCalendar),
    daily, stars: mergedStars, bestScores: mergedBest,
    plBestThresholds: mergePl(local.plBestThresholds, remote.plBestThresholds),
    plBestByDevice: { PC: mergePl(local.plBestByDevice?.PC, remote.plBestByDevice?.PC), Dotyk: mergePl(local.plBestByDevice?.Dotyk, remote.plBestByDevice?.Dotyk) },
    clinicalEvents: sanitizeClinicalEvents([...local.clinicalEvents, ...remote.clinicalEvents]),
    islandChestsClaimed: [...new Set([...local.islandChestsClaimed, ...remote.islandChestsClaimed])],
    claimedLevelRewards: [...new Set([...local.claimedLevelRewards, ...remote.claimedLevelRewards])],
    ownedItems: [...new Set([...local.ownedItems, ...remote.ownedItems])], badges: [...new Set([...local.badges, ...remote.badges])],
    weeklyEyeTests: mergeTests(local.weeklyEyeTests, remote.weeklyEyeTests), weeklyPatchEyeTests: mergeTests(local.weeklyPatchEyeTests, remote.weeklyPatchEyeTests)
  });
}

export function getGameStars(petState, gameId) {
  const map = (petState?.stars && petState.stars[gameId]) || {}; let total = 0;
  for (let l = 1; l <= 10; l += 1) total += Math.round(clamp(map[String(l)], 0, 3, 0));
  return { total, max: 30, levels: map };
}
export function getTotalStars(petState) {
  if (!petState?.stars) return 0; let sum = 0;
  for (const lvlMap of Object.values(petState.stars)) { if (lvlMap && typeof lvlMap === 'object') for (let l = 1; l <= 10; l += 1) sum += Math.round(clamp(lvlMap[String(l)], 0, 3, 0)); }
  return sum;
}
export function getMaxUnlockedLevel(petState, gameId, unlockAll = false) {
  if (unlockAll) return 10;
  const map = (petState?.stars && petState.stars[gameId]) || {}; let unlocked = 3;
  for (let lvl = 3; lvl < 10; lvl += 1) if ((map[String(lvl)] || 0) >= 1) unlocked = Math.max(unlocked, lvl + 1);
  return Math.round(clamp(unlocked, 3, 10, 3));
}
export function getPlBestThreshold(petState, key, deviceType = null) {
  if (!PL_KEYS.includes(key)) return null;
  if (deviceType === 'PC' || deviceType === 'Dotyk') return petState?.plBestByDevice?.[deviceType]?.[key] ?? null;
  return petState?.plBestThresholds?.[key] ?? null;
}
export function addClinicalEvent({ date = getTodayKey(), label, kind = 'other' } = {}) {
  const cleanLabel = String(label || '').trim().slice(0, 80); if (!cleanLabel) return loadPetState();
  const state = loadPetState();
  state.clinicalEvents.push({ id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: String(date).slice(0, 10), label: cleanLabel, kind: EVENT_KINDS.includes(kind) ? kind : 'other' });
  return savePetState(state, true);
}
export function deleteClinicalEvent(id) { const s = loadPetState(); s.clinicalEvents = s.clinicalEvents.filter((e) => e.id !== id); return savePetState(s, true); }
export function recordAdventureStepDone(therapyMode, gameId) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic'; const state = loadPetState();
  if (!state.daily.adventures) state.daily.adventures = createEmptyAdventures();
  if (!state.daily.adventures[mode].completed.includes(gameId)) { state.daily.adventures[mode].completed.push(gameId); return savePetState(state, true); }
  return state;
}
export function claimAdventureBonus(therapyMode) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic'; const state = loadPetState();
  const adv = state.daily.adventures?.[mode]; if (!adv || adv.bonusClaimed) return null;
  adv.bonusClaimed = true; state.xp += 30; state.level = calcLevelFromXp(state.xp);
  state.emeralds += 10; state.coins = (state.coins || 0) + 60; state.powerPoints = (state.powerPoints || 0) + 25; state.seasonPass.xp += 80;
  savePetState(state, true); return addDropShards(2, { level: 6, stars: 2, therapyMode: mode }).pet;
}
export function grantSurpriseBonus() { const s = loadPetState(); s.emeralds += 3; s.coins = (s.coins || 0) + 20; s.daily.surpriseDoneToday = (s.daily.surpriseDoneToday || 0) + 1; return savePetState(s, true); }
export function applyGymWeightLoss(kg = 1) {
  const state = loadPetState(); const drop = Math.max(1, Math.round(Number(kg) || 1)); const beforeKg = state.weightKg || 4;
  state.weightKg = Math.max(3, beforeKg - drop); state.chubbiness = Math.round(clamp((state.chubbiness ?? 28) - 18 * drop, 10, 100, 18)); state.mood = Math.min(100, state.mood + 6);
  const saved = savePetState(state, true); return { pet: saved, beforeKg, afterKg: saved.weightKg, lostKg: Math.max(0, beforeKg - saved.weightKg) };
}
export function recordFamilyCupResult(winner = 'lena', rivalName = 'Rodzic') {
  const state = loadPetState(); const rName = String(rivalName || 'Rodzic').trim().slice(0, 18) || 'Rodzic';
  if (!state.familyRivals[rName]) state.familyRivals[rName] = { lena: 0, rival: 0 };
  if (winner === 'lena') { state.familyCup.lenaWins += 1; state.familyRivals[rName].lena += 1; const stk = state.stickerAlbum.find((s) => s.date === getTodayKey()); if (stk) stk.holo = true; }
  else if (winner === 'parent') { state.familyCup.parentWins += 1; state.familyRivals[rName].rival += 1; }
  return savePetState(state, true);
}
export function waterGardenPlant() {
  const state = loadPetState(); if ((state.gardenPlant?.waterDrops || 0) <= 0) return null;
  state.gardenPlant.waterDrops -= 1; let bloomedSpecies = null;
  if (state.gardenPlant.stage >= 3) {
    bloomedSpecies = state.gardenPlant.species; state.gardenPlant.blooms.push(bloomedSpecies);
    state.gardenPlant.species = PLANT_SPECIES[(PLANT_SPECIES.indexOf(bloomedSpecies) + 1) % PLANT_SPECIES.length];
    state.gardenPlant.stage = 0; state.emeralds += 15; state.coins = (state.coins || 0) + 50; state.xp += 20; state.level = calcLevelFromXp(state.xp);
    savePetState(state, true); const sh = addDropShards(2, { level: 6, stars: 3 });
    return { pet: sh.pet, bloomedSpecies, shardsRes: sh };
  }
  state.gardenPlant.stage += 1; state.xp += 5; state.level = calcLevelFromXp(state.xp);
  return { pet: savePetState(state, true), bloomedSpecies };
}
export function claimPuzzlePostcard() {
  const state = loadPetState(); if ((state.puzzlePostcard?.tiles || 0) < 9) return null;
  const finishedId = POSTCARD_IDS[state.puzzlePostcard.index % POSTCARD_IDS.length];
  if (!state.puzzlePostcard.completed.includes(finishedId)) state.puzzlePostcard.completed.push(finishedId);
  state.puzzlePostcard.tiles = 0; state.puzzlePostcard.index = (state.puzzlePostcard.index + 1) % POSTCARD_IDS.length;
  state.emeralds += 20; state.coins = (state.coins || 0) + 70; state.xp += 25; state.level = calcLevelFromXp(state.xp);
  savePetState(state, true); const sh = addDropShards(3, { level: 7, stars: 3 });
  return { pet: sh.pet, finishedId, shardsRes: sh };
}
export function saveRoomDecorPos(decorId, room, xPct, yPct) {
  const state = loadPetState(); if (!state.roomDecors.unlocked.includes(decorId)) return state;
  const list = state.roomDecors.placed.filter((p) => !(p.id === decorId && p.room === room));
  list.push({ id: decorId, room, xPct: Math.round(clamp(xPct, 10, 90, 50)), yPct: Math.round(clamp(yPct, 24, 78, 66)) });
  state.roomDecors.placed = list; return savePetState(state, true);
}
export function consumePendingDrop(dropId = null) {
  const state = loadPetState(); if (!state.pendingDrops.length) return null;
  const idx = dropId ? state.pendingDrops.findIndex((d) => d.id === dropId) : 0;
  const [drop] = state.pendingDrops.splice(idx >= 0 ? idx : 0, 1); savePetState(state, true); return drop || null;
}
export function openDailyMysteryBox() {
  const state = loadPetState(); if (!state.daily.mysteryBoxReady || state.daily.mysteryBoxOpened) return null;
  const pickId = MAGIC_TREAT_IDS[Math.floor(Math.random() * MAGIC_TREAT_IDS.length)];
  const emeraldsGain = 6 + Math.floor(Math.random() * 6); const coinsGain = 40; const xpGain = 15;
  state.daily.mysteryBoxOpened = true; state.magicTreats[pickId] = (state.magicTreats[pickId] || 0) + 1;
  state.emeralds += emeraldsGain; state.coins = (state.coins || 0) + coinsGain; state.powerPoints = (state.powerPoints || 0) + 15; state.xp += xpGain; state.level = calcLevelFromXp(state.xp);
  savePetState(state, true); const sh = addDropShards(1, { level: 5, stars: 2 });
  return { pet: sh.pet, treatId: pickId, emeraldsGain, coinsGain, xpGain, shardsRes: sh };
}
export function claimWeeklyStickerChest() {
  const state = loadPetState(); const cal = state.weeklyCalendar;
  if (!cal || cal.chestClaimed || cal.days.length < 5) return null;
  cal.chestClaimed = true; state.emeralds += 30; state.coins = (state.coins || 0) + 120; state.powerPoints = (state.powerPoints || 0) + 60; state.xp += 45; state.level = calcLevelFromXp(state.xp);
  state.pokemonCards.unopenedPacks = Math.min(30, (state.pokemonCards.unopenedPacks || 0) + 1);
  savePetState(state, true); return addDropShards(DROP_SHARDS_NEEDED, { level: 8, stars: 3 }).pet;
}

export function getDailyLimitStatus(petState = loadPetState(), parentConfig = loadParentConfig(), therapyMode = 'dichoptic') {
  const totalPlayedSec = Math.max(0, petState.daily?.playSec || 0);
  const patchPlayedSec = Math.min(totalPlayedSec, Math.max(0, petState.daily?.patchPlaySec || 0));
  const dichopticPlayedSec = Math.max(0, totalPlayedSec - patchPlayedSec);
  const dichLimitMin = parentConfig.dailyLimitMin + (petState.daily?.bonusLimitMin || 0);
  const patchLimitMin = (parentConfig.patchDailyLimitMin || 20) + (petState.daily?.patchBonusLimitMin || 0);
  const dichLimitSec = dichLimitMin * 60; const patchLimitSec = patchLimitMin * 60;
  const isPatch = therapyMode === 'patch';
  const activePlayed = isPatch ? patchPlayedSec : dichopticPlayedSec;
  const activeLimitSec = isPatch ? patchLimitSec : dichLimitSec;
  const activeLimitMin = isPatch ? patchLimitMin : dichLimitMin;
  const sinceBreakSec = Math.max(0, petState.daily?.sinceBreakSec || 0);
  const breakIntervalSec = parentConfig.breakIntervalSec || 300;
  return {
    therapyMode: isPatch ? 'patch' : 'dichoptic', playedSec: activePlayed, limitSec: activeLimitSec, totalLimitMin: activeLimitMin,
    remainingSec: Math.max(0, activeLimitSec - activePlayed),
    pct: activeLimitSec > 0 ? Math.min(100, Math.round((activePlayed / activeLimitSec) * 100)) : 100, reached: activePlayed >= activeLimitSec,
    dichopticPlayedSec, dichopticLimitMin: dichLimitMin, dichopticLimitSec: dichLimitSec,
    dichopticPct: dichLimitSec > 0 ? Math.min(100, Math.round((dichopticPlayedSec / dichLimitSec) * 100)) : 100, dichopticReached: dichopticPlayedSec >= dichLimitSec,
    patchPlayedSec, patchLimitMin, patchLimitSec,
    patchPct: patchLimitSec > 0 ? Math.min(100, Math.round((patchPlayedSec / patchLimitSec) * 100)) : 100, patchReached: patchPlayedSec >= patchLimitSec,
    totalPlayedSec, totalScreenWarnReached: totalPlayedSec >= (parentConfig.totalScreenWarnMin || 45) * 60,
    sinceBreakSec, breakIntervalSec, needsBreak202020: sinceBreakSec >= breakIntervalSec
  };
}

export function isDailyWinQualified(summary) {
  return summary?.dataQuality !== 'low_attention' && Math.round(clamp(summary?.accuracyPct, 0, 100, 0)) >= WIN_ACCURACY_MIN_PCT;
}

export function recordCompletedRoundProgress(summary) {
  const state = loadPetState(); const today = getTodayKey();
  const gameId = String(summary.gameId || 'unknown');
  const therapyMode = summary.therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const isPl = Boolean(summary.isPlGame); const level = Math.round(clamp(summary.level, 1, 10, 1));
  const durationSec = Math.max(1, Math.round(Number(summary.durationSec) || 45));
  const hits = Math.max(0, Math.floor(Number(summary.hits) || 0));
  const fusionHits = Math.max(0, Math.floor(Number(summary.fusionHits) || 0));
  const accuracyPct = Math.round(clamp(summary.accuracyPct, 0, 100, 0));
  const starsEarned = Math.round(clamp(summary.starsEarned, 0, 3, 0));
  const lowAttention = summary.dataQuality === 'low_attention';
  const plLocks = Math.round(clamp(summary.plLocks, 0, 5, 0));

  const limitBefore = getDailyLimitStatus(state, loadParentConfig(), therapyMode);
  const dailyCapReached = Boolean(limitBefore.reached);
  const countedAsWin = !lowAttention && !dailyCapReached && accuracyPct >= WIN_ACCURACY_MIN_PCT;

  const activeHeroId = state.roster.activeHero || 'lena';
  const activeHelperId = state.roster.activeHelper || 'piorun';
  if (!state.roster.heroes[activeHeroId]) state.roster.heroes[activeHeroId] = sanitizeCharEntry(null, activeHeroId, true);
  if (!state.roster.helpers[activeHelperId]) state.roster.helpers[activeHelperId] = sanitizeCharEntry(null, activeHelperId, true);
  const heroRec = state.roster.heroes[activeHeroId];
  const helperRec = state.roster.helpers[activeHelperId];

  const econ = dailyCapReached
    ? { xpGain: 0, coinGain: 0, powerPointsGain: 0, emeraldGain: 0, seasonXpGain: 0, trophiesGain: 0, streakBonus: 0 }
    : calcRoundEconomyRewards({ hits, fusionHits, starsEarned, winStreakBefore: heroRec.winStreak || 0, lowAttention });
  const { xpGain, coinGain, powerPointsGain, emeraldGain, seasonXpGain, trophiesGain, streakBonus } = econ;

  let heroTrophiesGain = 0; let helperTrophiesGain = 0; let prestigeEarned = false;
  if (!lowAttention && !dailyCapReached) {
    heroTrophiesGain = trophiesGain;
    helperTrophiesGain = Math.max(2, Math.round(trophiesGain * 0.5));
    heroRec.trophies += heroTrophiesGain;
    heroRec.bestTrophies = Math.max(heroRec.bestTrophies || 0, heroRec.trophies);
    if (countedAsWin) { heroRec.wins = (heroRec.wins || 0) + 1; heroRec.winStreak = (heroRec.winStreak || 0) + 1; }
    if (heroRec.trophies >= PRESTIGE_TROPHIES && (heroRec.prestige || 0) < 1) { heroRec.prestige = 1; prestigeEarned = true; }

    helperRec.trophies += helperTrophiesGain;
    helperRec.bestTrophies = Math.max(helperRec.bestTrophies || 0, helperRec.trophies);
    if (countedAsWin) { helperRec.wins = (helperRec.wins || 0) + 1; helperRec.winStreak = (helperRec.winStreak || 0) + 1; }
    if (helperRec.trophies >= PRESTIGE_TROPHIES && (helperRec.prestige || 0) < 1) { helperRec.prestige = 1; prestigeEarned = true; }
  }

  const levelBefore = state.level;
  state.xp += xpGain; state.level = calcLevelFromXp(state.xp);
  state.emeralds += emeraldGain;
  state.coins = (state.coins || 0) + coinGain;
  state.powerPoints = (state.powerPoints || 0) + powerPointsGain;
  state.seasonPass.xp += seasonXpGain;
  state.mood = Math.min(100, state.mood + 4);
  state.isSleeping = false;
  state.totalPlaySec += durationSec; state.totalRounds += 1;
  state.lastNeedsTickAt = Date.now();

  let streakSavedByFreeze = false;
  if (state.lastPlayedDate !== today) {
    const gap = state.lastPlayedDate ? daysBetweenKeys(state.lastPlayedDate, today) : 999;
    if (gap === 1) state.streakDays += 1;
    else if ((gap === 2 || gap === 3) && state.streakDays >= 2 && (state.streakFreezes || 0) >= 1) {
      state.streakFreezes -= 1; state.streakDays += 1; state.streakSavedDate = today; streakSavedByFreeze = true;
    } else state.streakDays = 1;
    state.lastPlayedDate = today;
  }

  const dayIdx = getWeekdayIndexMon0();
  if (!state.weeklyCalendar.days.includes(dayIdx)) { state.weeklyCalendar.days.push(dayIdx); state.weeklyCalendar.days.sort((a, b) => a - b); }
  const existingStk = state.stickerAlbum.find((st) => st.date === today);
  const makeHolo = starsEarned >= 3 || state.weeklyCalendar.days.length >= 5;
  if (!existingStk) { state.stickerAlbum.push({ date: today, ico: WEEK_STICKERS[dayIdx] || '⭐', mode: therapyMode, holo: makeHolo }); state.stickerAlbum = state.stickerAlbum.slice(-120); }
  else if (makeHolo) existingStk.holo = true;

  const boxJustUnlocked = !state.daily.mysteryBoxReady; state.daily.mysteryBoxReady = true;
  if (countedAsWin && (state.daily.winsToday || 0) < MAX_DAILY_WINS) {
    state.daily.winsToday = (state.daily.winsToday || 0) + 1;
  }
  if (!lowAttention && !dailyCapReached && (state.puzzlePostcard.tiles || 0) < 9) {
    state.puzzlePostcard.tiles += 1;
  }

  let shardsGain = 0; let queuedDrop = null;
  if (!lowAttention && !dailyCapReached) {
    shardsGain = 1;
    let shTotal = (state.dropShards || 0) + shardsGain;
    if (shTotal >= DROP_SHARDS_NEEDED && state.pendingDrops.length < 10) {
      shTotal -= DROP_SHARDS_NEEDED;
      queuedDrop = { id: `drp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, level, stars: starsEarned, isPlGame: isPl, plLocks, therapyMode, createdAt: Date.now() };
      state.pendingDrops.push(queuedDrop); state.daily.dropsEarnedToday = (state.daily.dropsEarnedToday || 0) + 1;
    }
    state.dropShards = Math.min(DROP_SHARDS_NEEDED - 1, shTotal);
  }

  state.daily.playSec += durationSec; state.daily.sinceBreakSec += durationSec; state.daily.roundsToday += 1;
  if (therapyMode === 'patch') { state.daily.patchPlaySec += durationSec; state.daily.patchRoundsToday += 1; if (isPl) state.daily.plRoundsToday += 1; else state.daily.patchActionRoundsToday += 1; }
  else state.daily.dichopticRoundsToday += 1;
  if (lowAttention) state.daily.lowAttentionCountToday = (state.daily.lowAttentionCountToday || 0) + 1;
  if (!state.daily.gamesPlayedToday.includes(gameId)) state.daily.gamesPlayedToday.push(gameId);
  state.daily.fusionCaughtToday += fusionHits;
  if (accuracyPct >= 80 && !lowAttention) state.daily.highAccRoundsToday += 1;
  if (!state.daily.adventures) state.daily.adventures = createEmptyAdventures();
  if (!state.daily.adventures[therapyMode].completed.includes(gameId)) state.daily.adventures[therapyMode].completed.push(gameId);

  let improvedPlThreshold = false; let newScoreRecord = false;
  const plKey = summary.plKey || null; const plVal = Number(summary.plThresholdValue);
  const dev = summary.deviceType === 'Dotyk' ? 'Dotyk' : 'PC';
  if (isPl && plKey && PL_KEYS.includes(plKey) && Number.isFinite(plVal) && plVal > 0 && !lowAttention) {
    const cleanVal = Number(plVal.toFixed(2));
    const higherBetter = HIGHER_BETTER_PL_KEYS.has(plKey);
    const isBetter = (cur) => cur === null || (higherBetter ? cleanVal > cur : cleanVal < cur);
    if (isBetter(state.plBestThresholds[plKey])) { state.plBestThresholds[plKey] = cleanVal; improvedPlThreshold = true; }
    if (isBetter(state.plBestByDevice[dev][plKey])) { state.plBestByDevice[dev][plKey] = cleanVal; }
  }

  const starKey = (therapyMode === 'patch' && !isPl) ? `${gameId}__patch` : gameId;
  if (!state.stars[starKey]) state.stars[starKey] = {};
  const prevStars = state.stars[starKey][String(level)] || 0;
  const bestStars = Math.max(prevStars, starsEarned);
  state.stars[starKey][String(level)] = bestStars;
  state.daily.starsEarnedToday += starsEarned;

  if (!lowAttention) {
    const prevBest = state.bestScores[starKey] || { score: 0, accuracyPct: 0, maxCombo: 0, bestRtMs: null };
    const newSc = Number(summary.score) || 0;
    if (prevBest.score > 0 && newSc > prevBest.score) { newScoreRecord = true; state.lastRecordEvent = { gameName: String(summary.gameName || gameId).slice(0, 32), date: today }; }
    const rtMs = Number(summary.medianReactionMs || summary.avgReactionMs) || null;
    state.bestScores[starKey] = { score: Math.max(prevBest.score || 0, newSc), accuracyPct: Math.max(prevBest.accuracyPct || 0, accuracyPct), maxCombo: Math.max(prevBest.maxCombo || 0, Number(summary.maxCombo) || 0), bestRtMs: prevBest.bestRtMs && rtMs ? Math.min(prevBest.bestRtMs, rtMs) : (prevBest.bestRtMs || rtMs) };
  }

  const saved = savePetState(state, true);
  return {
    petState: saved, xpGain, coinGain, powerPointsGain, emeraldGain, seasonXpGain,
    trophiesGain: heroTrophiesGain, helperTrophiesGain, streakBonus, prestigeEarned,
    countedAsWin, dailyCapReached, winsToday: saved.daily.winsToday,
    levelBefore, levelAfter: saved.level, leveledUp: saved.level > levelBefore,
    starsEarned, newStarsDelta: Math.max(0, bestStars - prevStars),
    improvedPlThreshold, newScoreRecord, streakSavedByFreeze, lowAttention, boxJustUnlocked, queuedDrop,
    shardsGain, shardsAfter: saved.dropShards
  };
}

export function recordBreak202020() {
  const state = loadPetState(); state.daily.sinceBreakSec = 0; state.daily.breaksCompleted += 1;
  state.xp += 10; state.level = calcLevelFromXp(state.xp); state.emeralds += 2; state.coins = (state.coins || 0) + 15; state.powerPoints = (state.powerPoints || 0) + 5;
  state.energy = Math.round(clamp(state.energy + 25, 25, 100, 100)); state.mood = Math.round(clamp(state.mood + 5, 40, 100, 100));
  state.lastNeedsTickAt = Date.now(); return savePetState(state, true);
}
export function recordPatchSelfCheck() { const s = loadPetState(); s.daily.patchCheckPassedAt = Date.now(); return savePetState(s, false); }
export function addBonusDailyMinutes(minutes = 10, therapyMode = 'dichoptic') {
  const state = loadPetState();
  if (therapyMode === 'patch') state.daily.patchBonusLimitMin = Math.round(clamp((state.daily.patchBonusLimitMin || 0) + minutes, 0, 45, 0));
  else state.daily.bonusLimitMin = Math.round(clamp((state.daily.bonusLimitMin || 0) + minutes, 0, 60, 0));
  return savePetState(state, true);
}