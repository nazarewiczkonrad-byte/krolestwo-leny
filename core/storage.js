/**
 * Królestwo Leny — Moduł pamięci lokalnej, konfiguracji i stanu świata (pet_state)
 * Krok 1.2 | Czysty ES Module | Zero zewnętrznych zależności
 *
 * Rozdział danych (Sekcja 2.2 planu v3.1):
 * - WYŁĄCZNIE LOKALNE per urządzenie: kalibracja kolorów R/G + karta 8,5 cm (pxPerMm).
 * - WSPÓLNE (gotowe do synchronizacji z Supabase): sesje, pet_state, parent_config.
 */

export const STORAGE_LIMITS = Object.freeze({
  MAX_SYNCED_SESSIONS: 150,
  MIN_CONTRAST: 20,
  MAX_CONTRAST: 100,
  MIN_LEVEL: 1,
  MAX_LEVEL: 10,
  MIN_PX_PER_MM: 2,
  MAX_PX_PER_MM: 25,
  MIN_SIZE_MULT: 0.7,
  MAX_SIZE_MULT: 2.2,
  MIN_DAILY_MIN: 5,
  MAX_DAILY_MIN: 90,
  MAX_PET_LEVEL: 50
});

const KEYS = Object.freeze({
  DEVICE_CAL: 'kl_device_cal_v1',
  PARENT_CFG: 'kl_parent_cfg_v1',
  SESSIONS: 'kl_sessions_v1',
  PET_STATE: 'kl_pet_state_v1',
  UI_STATE: 'kl_ui_state_v1',
  CLOUD_CFG: 'kl_cloud_cfg_v1'
});

// Fallback w pamięci RAM, gdyby localStorage było zablokowane lub przepełnione
const memStore = new Map();

/**
 * Twarde ograniczenie liczby do zakresu [min, max] z ochroną przed NaN / Infinity.
 */
export function clamp(val, min, max, fallback = min) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

/**
 * Lokalna data w formacie YYYY-MM-DD (bez przesunięć strefy UTC).
 */
export function getTodayKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(dateObj = new Date()) {
  const prev = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() - 1, 12, 0, 0);
  return getTodayKey(prev);
}

/**
 * Bezpieczny odczyt JSON z localStorage (try/catch + fallback RAM).
 */
export function safeGet(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      return JSON.parse(raw);
    }
  } catch {
    // Przejdź cicho do pamięci RAM
  }
  if (memStore.has(key)) {
    try {
      return JSON.parse(memStore.get(key));
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Bezpieczny zapis JSON do localStorage (try/catch + kopia w RAM).
 */
export function safeSet(key, value) {
  let serialized = '';
  try {
    serialized = JSON.stringify(value);
  } catch {
    return false;
  }
  memStore.set(key, serialized);
  try {
    window.localStorage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// ============================================================================
// 1. PROFILE KOLORÓW I KALIBRACJA FIZYCZNA (WYŁĄCZNIE LOKALNE PER URZĄDZENIE!)
// ============================================================================

export const DEFAULT_PROFILES = Object.freeze([
  {
    id: 'main-calibrated',
    name: 'Mój główny profil (Skalibrowany)',
    bgMode: 'dark',
    bgAntiCrosstalk: 6,
    leftGreen: { r: 0, g: 28, b: 10, luminance: 100 },
    rightRed: { r: 89, g: 0, b: 0, luminance: 95 },
    builtin: true
  },
  {
    id: 'home-light',
    name: 'Okulary domowe (Jasne)',
    bgMode: 'light',
    bgAntiCrosstalk: 8,
    leftGreen: { r: 248, g: 35, b: 35, luminance: 100 },
    rightRed: { r: 25, g: 242, b: 210, luminance: 95 },
    builtin: true
  },
  {
    id: 'desk-monitor',
    name: 'Monitor biurko',
    bgMode: 'dark',
    bgAntiCrosstalk: 8,
    leftGreen: { r: 0, g: 42, b: 12, luminance: 100 },
    rightRed: { r: 105, g: 0, b: 0, luminance: 95 },
    builtin: true
  },
  {
    id: 'tablet-lcd',
    name: 'Tablet',
    bgMode: 'dark',
    bgAntiCrosstalk: 10,
    leftGreen: { r: 0, g: 48, b: 14, luminance: 100 },
    rightRed: { r: 115, g: 0, b: 0, luminance: 95 },
    builtin: true
  },
  {
    id: 'phone-oled',
    name: 'Telefon OLED',
    bgMode: 'dark',
    bgAntiCrosstalk: 4,
    leftGreen: { r: 0, g: 32, b: 10, luminance: 100 },
    rightRed: { r: 92, g: 0, b: 0, luminance: 95 },
    builtin: true
  }
]);

function sanitizeChannel(ch, def) {
  const src = ch && typeof ch === 'object' ? ch : def;
  return {
    r: Math.round(clamp(src.r, 0, 255, def.r)),
    g: Math.round(clamp(src.g, 0, 255, def.g)),
    b: Math.round(clamp(src.b, 0, 255, def.b)),
    luminance: Math.round(clamp(src.luminance, 10, 100, def.luminance))
  };
}

export function sanitizeProfile(prof, fallback = DEFAULT_PROFILES[0]) {
  const src = prof && typeof prof === 'object' ? prof : fallback;
  return {
    id: String(src.id || `custom-${Date.now()}`).slice(0, 60),
    name: String(src.name || 'Własny profil').trim().slice(0, 60) || 'Własny profil',
    bgMode: src.bgMode === 'light' ? 'light' : 'dark',
    bgAntiCrosstalk: Math.round(clamp(src.bgAntiCrosstalk, 0, 40, fallback.bgAntiCrosstalk)),
    leftGreen: sanitizeChannel(src.leftGreen, fallback.leftGreen),
    rightRed: sanitizeChannel(src.rightRed, fallback.rightRed),
    builtin: Boolean(src.builtin)
  };
}

function createDefaultDeviceCalibration() {
  return {
    activeProfileId: 'main-calibrated',
    profiles: cloneDeep(DEFAULT_PROFILES),
    pxPerMm: 3.78, // Standardowy ekran PC (~96 DPI), aktualizowane suwakiem Karty 8,5 cm
    cardCalibrated: false,
    previewMode: 'anaglyph'
  };
}

export function loadDeviceCalibration() {
  const def = createDefaultDeviceCalibration();
  const saved = safeGet(KEYS.DEVICE_CAL, null);
  if (!saved || typeof saved !== 'object') return def;

  const rawProfiles = Array.isArray(saved.profiles) && saved.profiles.length > 0
    ? saved.profiles
    : def.profiles;

  const sanitizedProfiles = rawProfiles.map((p) => {
    const matchBuiltin = DEFAULT_PROFILES.find((b) => b.id === p?.id);
    return sanitizeProfile(p, matchBuiltin || DEFAULT_PROFILES[0]);
  });

  // Upewnij się, że główny skalibrowany profil Leny zawsze istnieje
  if (!sanitizedProfiles.some((p) => p.id === 'main-calibrated')) {
    sanitizedProfiles.unshift(cloneDeep(DEFAULT_PROFILES[0]));
  }

  const activeExists = sanitizedProfiles.some((p) => p.id === saved.activeProfileId);
  const allowedPreviews = ['anaglyph', 'sim-left', 'sim-right', 'contrast-mask'];

  return {
    activeProfileId: activeExists ? saved.activeProfileId : 'main-calibrated',
    profiles: sanitizedProfiles,
    pxPerMm: Number(clamp(saved.pxPerMm, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78).toFixed(3)),
    cardCalibrated: Boolean(saved.cardCalibrated),
    previewMode: allowedPreviews.includes(saved.previewMode) ? saved.previewMode : 'anaglyph'
  };
}

export function saveDeviceCalibration(patch) {
  const current = loadDeviceCalibration();
  const merged = {
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {})
  };
  safeSet(KEYS.DEVICE_CAL, merged);
  return loadDeviceCalibration();
}

export function getActiveProfile() {
  const cal = loadDeviceCalibration();
  return cal.profiles.find((p) => p.id === cal.activeProfileId) || cal.profiles[0];
}

export function upsertColorProfile(profile) {
  const cal = loadDeviceCalibration();
  const clean = sanitizeProfile(profile, DEFAULT_PROFILES[0]);
  const idx = cal.profiles.findIndex((p) => p.id === clean.id);
  if (idx >= 0) {
    cal.profiles[idx] = clean;
  } else {
    cal.profiles.push(clean);
  }
  cal.activeProfileId = clean.id;
  return saveDeviceCalibration(cal);
}

export function deleteColorProfile(profileId) {
  if (profileId === 'main-calibrated') return loadDeviceCalibration();
  const cal = loadDeviceCalibration();
  cal.profiles = cal.profiles.filter((p) => p.id !== profileId);
  if (cal.activeProfileId === profileId) {
    cal.activeProfileId = 'main-calibrated';
  }
  return saveDeviceCalibration(cal);
}

export function resetDeviceCalibration() {
  const def = createDefaultDeviceCalibration();
  safeSet(KEYS.DEVICE_CAL, def);
  return def;
}

// ============================================================================
// 2. USTAWIENIA RODZICA (TERAPIA + ZABEZPIECZENIA)
// ============================================================================

export const DEFAULT_PARENT_CONFIG = Object.freeze({
  rightEyeContrast: 60,        // Domyślnie 60% dla oka P (dominującego)
  dailyLimitMin: 30,           // 30 min = 1800 s realnej gry
  breakIntervalSec: 300,       // Przerwa 20-20-20 co 5 minut między rundami
  roundDurationSec: 45,        // Standardowy czas rundy
  autoBalance: false,          // Auto-Balans Staircase (domyślnie wyłączony)
  scaleTargetContrast: true,   // Poz.1: 100% -> Poz.5-10: 80% (twardy próg 80%)
  allowRoleRotation: false,    // ZABLOKOWANA domyślnie!
  rolesSwapped: false,         // ZAWSZE false, jeśli allowRoleRotation === false
  requireFourShapeTest: true,  // Test 4 Kształtów przed startem rundy
  testMode: false,             // Tryb Testowy Rodzica (nie zapisuje wyników Leny)
  unlockAllLevels: false,      // Odblokowanie wszystkich poziomów 1-10 przez Rodzica
  parentPin: '1234',           // Lokalny 4-cyfrowy PIN Rodzica
  updatedAt: null
});

function sanitizeParentConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowRot = Boolean(src.allowRoleRotation);
  const pinStr = String(src.parentPin ?? DEFAULT_PARENT_CONFIG.parentPin).replace(/\D/g, '').slice(0, 4);

  return {
    rightEyeContrast: Math.round(clamp(
      src.rightEyeContrast,
      STORAGE_LIMITS.MIN_CONTRAST,
      STORAGE_LIMITS.MAX_CONTRAST,
      DEFAULT_PARENT_CONFIG.rightEyeContrast
    )),
    dailyLimitMin: Math.round(clamp(
      src.dailyLimitMin,
      STORAGE_LIMITS.MIN_DAILY_MIN,
      STORAGE_LIMITS.MAX_DAILY_MIN,
      DEFAULT_PARENT_CONFIG.dailyLimitMin
    )),
    breakIntervalSec: Math.round(clamp(src.breakIntervalSec, 120, 900, DEFAULT_PARENT_CONFIG.breakIntervalSec)),
    roundDurationSec: Math.round(clamp(src.roundDurationSec, 20, 120, DEFAULT_PARENT_CONFIG.roundDurationSec)),
    autoBalance: Boolean(src.autoBalance),
    scaleTargetContrast: src.scaleTargetContrast !== undefined ? Boolean(src.scaleTargetContrast) : true,
    allowRoleRotation: allowRot,
    // Zasada bezwzględna: wyłączenie rotacji automatycznie resetuje rolesSwapped = false
    rolesSwapped: allowRot ? Boolean(src.rolesSwapped) : false,
    requireFourShapeTest: src.requireFourShapeTest !== undefined ? Boolean(src.requireFourShapeTest) : true,
    testMode: Boolean(src.testMode),
    unlockAllLevels: Boolean(src.unlockAllLevels),
    parentPin: pinStr.length === 4 ? pinStr : DEFAULT_PARENT_CONFIG.parentPin,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : null
  };
}

export function loadParentConfig() {
  const saved = safeGet(KEYS.PARENT_CFG, null);
  return sanitizeParentConfig(saved);
}

export function saveParentConfig(patch) {
  const current = loadParentConfig();
  const next = sanitizeParentConfig({
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {}),
    updatedAt: new Date().toISOString()
  });
  safeSet(KEYS.PARENT_CFG, next);
  return next;
}

/**
 * Zwraca wyłącznie pola współdzielone w tabeli `parent_config` Supabase
 * (bez lokalnego PIN-u i trybu testowego).
 */
export function getCloudSyncableParentConfig() {
  const cfg = loadParentConfig();
  return {
    right_eye_contrast: cfg.rightEyeContrast,
    daily_limit_min: cfg.dailyLimitMin,
    auto_balance: cfg.autoBalance,
    scale_target_contrast: cfg.scaleTargetContrast,
    allow_role_rotation: cfg.allowRoleRotation,
    updated_at: cfg.updatedAt || new Date().toISOString()
  };
}

/**
 * Nakłada zdalny `parent_config` z chmury bez ruszania lokalnego PIN-u ani kalibracji R/G.
 */
export function applyRemoteParentConfig(remote) {
  if (!remote || typeof remote !== 'object') return loadParentConfig();
  const current = loadParentConfig();
  return saveParentConfig({
    rightEyeContrast: remote.right_eye_contrast ?? current.rightEyeContrast,
    dailyLimitMin: remote.daily_limit_min ?? current.dailyLimitMin,
    autoBalance: remote.auto_balance ?? current.autoBalance,
    scaleTargetContrast: remote.scale_target_contrast ?? current.scaleTargetContrast,
    allowRoleRotation: remote.allow_role_rotation ?? current.allowRoleRotation
  });
}

// ============================================================================
// 3. HISTORIA SESJI + KOLEJKA OFFLINE (OKNO 150 ZSYNCHRONIZOWANYCH)
// ============================================================================

function trimSessionsWindow(sessions) {
  if (!Array.isArray(sessions)) return [];
  const unsynced = [];
  const synced = [];

  for (const s of sessions) {
    if (!s || !s.id) continue;
    if (s.synced === true) synced.push(s);
    else unsynced.push(s);
  }

  // Sortuj malejąco po dacie (najnowsze pierwsze) i zachowaj max 150 zsynchronizowanych
  synced.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  const keptSynced = synced.slice(0, STORAGE_LIMITS.MAX_SYNCED_SESSIONS);

  const combined = [...unsynced, ...keptSynced];
  combined.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  return combined;
}

export function loadSessions() {
  const raw = safeGet(KEYS.SESSIONS, []);
  return Array.isArray(raw) ? raw : [];
}

export function saveSession(session) {
  if (!session || !session.id) return false;
  const list = loadSessions();
  const idx = list.findIndex((item) => item.id === session.id);
  const record = {
    ...session,
    patientTag: 'corka_8',
    level: Math.round(clamp(session.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)),
    starsEarned: Math.round(clamp(session.starsEarned, 0, 3, 0)),
    fatigue: Math.round(clamp(session.fatigue, 1, 5, 1)),
    synced: Boolean(session.synced)
  };

  if (idx >= 0) list[idx] = record;
  else list.unshift(record);

  const trimmed = trimSessionsWindow(list);
  return safeSet(KEYS.SESSIONS, trimmed);
}

export function updateSession(id, patch) {
  if (!id || !patch || typeof patch !== 'object') return null;
  const list = loadSessions();
  const idx = list.findIndex((s) => s.id === id);
  if (idx < 0) return null;

  const updated = {
    ...list[idx],
    ...patch
  };
  if (patch.fatigue !== undefined) {
    updated.fatigue = Math.round(clamp(patch.fatigue, 1, 5, 1));
  }
  list[idx] = updated;
  safeSet(KEYS.SESSIONS, trimSessionsWindow(list));
  return updated;
}

export function getUnsyncedSessions() {
  return loadSessions().filter((s) => s && s.synced !== true);
}

export function markSessionsSynced(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const idSet = new Set(ids);
  const list = loadSessions().map((s) => (idSet.has(s.id) ? { ...s, synced: true } : s));
  safeSet(KEYS.SESSIONS, trimSessionsWindow(list));
}

// ============================================================================
// 4. STAN ŚWIATA „KRÓLESTWO LENY MAX” (pet_state: XP 1–50, 720 GWIAZDEK, 30 MIN)
// ============================================================================

/**
 * Wymagane XP na przejście z poziomu `lvl` do `lvl + 1` (łagodna krzywa 1..50).
 */
export function xpNeededForLevel(lvl) {
  const clean = Math.round(clamp(lvl, 1, STORAGE_LIMITS.MAX_PET_LEVEL, 1));
  return 75 + (clean - 1) * 25;
}

/**
 * Wylicza poziom pupila (1..50) z całkowitego XP.
 */
export function calcLevelFromXp(totalXp) {
  let remaining = Math.max(0, Math.floor(Number(totalXp) || 0));
  let lvl = 1;
  while (lvl < STORAGE_LIMITS.MAX_PET_LEVEL) {
    const need = xpNeededForLevel(lvl);
    if (remaining < need) break;
    remaining -= need;
    lvl += 1;
  }
  return lvl;
}

/**
 * Zwraca szczegółowy postęp paska XP dla obecnego poziomu.
 */
export function getXpProgress(totalXp) {
  let remaining = Math.max(0, Math.floor(Number(totalXp) || 0));
  let lvl = 1;
  while (lvl < STORAGE_LIMITS.MAX_PET_LEVEL) {
    const need = xpNeededForLevel(lvl);
    if (remaining < need) {
      return {
        level: lvl,
        currentXpInLevel: remaining,
        neededForNext: need,
        pct: Math.round((remaining / need) * 100),
        isMax: false
      };
    }
    remaining -= need;
    lvl += 1;
  }
  return {
    level: STORAGE_LIMITS.MAX_PET_LEVEL,
    currentXpInLevel: 1,
    neededForNext: 1,
    pct: 100,
    isMax: true
  };
}

function createEmptyDaily(dateKey = getTodayKey()) {
  return {
    date: dateKey,
    playSec: 0,
    bonusLimitMin: 0,
    sinceBreakSec: 0,
    breaksCompleted: 0,
    roundsToday: 0,
    gamesPlayedToday: [],
    fusionCaughtToday: 0,
    highAccRoundsToday: 0,
    starsEarnedToday: 0,
    petInteractionsToday: 0,
    missionsClaimed: [],
    chestsClaimed: []
  };
}

export function createDefaultPetState() {
  return {
    id: 'corka_8',
    revision: 0,
    updatedAt: new Date().toISOString(),
    petName: 'Mruczek',
    species: 'cat',          // 'cat' | 'bunny' | 'fox' | 'dragon'
    furColor: 'cream',       // 5 kolorów futerka
    dayTimeTheme: 'sunset',  // 'sunset' | 'day' | 'night'
    xp: 0,
    level: 1,
    emeralds: 50,
    houseLevel: 1,           // 1..4 (Domek -> Willa -> Zamek -> Kryształowy Pałac)
    mood: 100,
    streakDays: 0,
    lastPlayedDate: null,
    totalPlaySec: 0,
    totalRounds: 0,
    daily: createEmptyDaily(),
    stars: {},               // { [gameId]: { '1': 0..3, ..., '10': 0..3 } }
    bestScores: {},          // { [gameId]: { score, accuracyPct, maxCombo, bestRtMs } }
    islandChestsClaimed: [],
    claimedLevelRewards: [],
    ownedItems: ['species_cat', 'fur_cream', 'house_1'],
    equipped: {
      hat: null,
      wings: null,
      hand: null,
      aura: null,
      companion: null,
      garden: []
    },
    badges: [],
    weeklyEyeTests: []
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
      if (lvl >= 1 && lvl <= 10) {
        out[gameId][String(lvl)] = Math.round(clamp(val, 0, 3, 0));
      }
    }
  }
  return out;
}

function sanitizePetState(raw) {
  const def = createDefaultPetState();
  const src = raw && typeof raw === 'object' ? raw : def;
  const today = getTodayKey();

  const xp = Math.max(0, Math.floor(Number(src.xp) || 0));
  const rawDaily = src.daily && typeof src.daily === 'object' ? src.daily : createEmptyDaily(today);
  const daily = rawDaily.date === today
    ? {
        ...createEmptyDaily(today),
        ...rawDaily,
        date: today,
        playSec: Math.max(0, Math.floor(Number(rawDaily.playSec) || 0)),
        bonusLimitMin: Math.round(clamp(rawDaily.bonusLimitMin, 0, 60, 0)),
        sinceBreakSec: Math.max(0, Math.floor(Number(rawDaily.sinceBreakSec) || 0)),
        breaksCompleted: Math.max(0, Math.floor(Number(rawDaily.breaksCompleted) || 0)),
        roundsToday: Math.max(0, Math.floor(Number(rawDaily.roundsToday) || 0)),
        gamesPlayedToday: Array.isArray(rawDaily.gamesPlayedToday) ? [...new Set(rawDaily.gamesPlayedToday)] : [],
        fusionCaughtToday: Math.max(0, Math.floor(Number(rawDaily.fusionCaughtToday) || 0)),
        highAccRoundsToday: Math.max(0, Math.floor(Number(rawDaily.highAccRoundsToday) || 0)),
        starsEarnedToday: Math.max(0, Math.floor(Number(rawDaily.starsEarnedToday) || 0)),
        petInteractionsToday: Math.max(0, Math.floor(Number(rawDaily.petInteractionsToday) || 0)),
        missionsClaimed: Array.isArray(rawDaily.missionsClaimed) ? [...new Set(rawDaily.missionsClaimed)] : [],
        chestsClaimed: Array.isArray(rawDaily.chestsClaimed) ? [...new Set(rawDaily.chestsClaimed)] : []
      }
    : createEmptyDaily(today);

  const rawEq = src.equipped && typeof src.equipped === 'object' ? src.equipped : def.equipped;

  return {
    ...def,
    id: 'corka_8',
    revision: Math.max(0, Math.floor(Number(src.revision) || 0)),
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
    petName: String(src.petName || def.petName).trim().slice(0, 24) || def.petName,
    species: ['cat', 'bunny', 'fox', 'dragon'].includes(src.species) ? src.species : 'cat',
    furColor: String(src.furColor || 'cream').slice(0, 24),
    dayTimeTheme: ['sunset', 'day', 'night'].includes(src.dayTimeTheme) ? src.dayTimeTheme : 'sunset',
    xp,
    level: calcLevelFromXp(xp),
    emeralds: Math.max(0, Math.floor(Number(src.emeralds) || 0)),
    houseLevel: Math.round(clamp(src.houseLevel, 1, 4, 1)),
    mood: Math.round(clamp(src.mood, 0, 100, 100)),
    streakDays: Math.max(0, Math.floor(Number(src.streakDays) || 0)),
    lastPlayedDate: typeof src.lastPlayedDate === 'string' ? src.lastPlayedDate : null,
    totalPlaySec: Math.max(0, Math.floor(Number(src.totalPlaySec) || 0)),
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    daily,
    stars: sanitizeStarsMap(src.stars),
    bestScores: src.bestScores && typeof src.bestScores === 'object' ? cloneDeep(src.bestScores) : {},
    islandChestsClaimed: Array.isArray(src.islandChestsClaimed) ? [...new Set(src.islandChestsClaimed)] : [],
    claimedLevelRewards: Array.isArray(src.claimedLevelRewards) ? [...new Set(src.claimedLevelRewards)] : [],
    ownedItems: Array.isArray(src.ownedItems) && src.ownedItems.length > 0
      ? [...new Set(src.ownedItems)]
      : [...def.ownedItems],
    equipped: {
      hat: rawEq.hat || null,
      wings: rawEq.wings || null,
      hand: rawEq.hand || null,
      aura: rawEq.aura || null,
      companion: rawEq.companion || null,
      garden: Array.isArray(rawEq.garden) ? [...new Set(rawEq.garden)] : []
    },
    badges: Array.isArray(src.badges) ? [...new Set(src.badges)] : [],
    weeklyEyeTests: Array.isArray(src.weeklyEyeTests) ? src.weeklyEyeTests.slice(-30) : []
  };
}

export function loadPetState() {
  const raw = safeGet(KEYS.PET_STATE, null);
  return sanitizePetState(raw);
}

export function savePetState(nextState, bumpRevision = true) {
  const clean = sanitizePetState(nextState);
  if (bumpRevision) {
    clean.revision += 1;
  }
  clean.updatedAt = new Date().toISOString();
  safeSet(KEYS.PET_STATE, clean);
  return clean;
}

/**
 * Bezpieczne łączenie stanu z chmury i lokalnego (nigdy nie traci XP, gwiazdek ani przedmiotów!).
 */
export function mergePetStates(localRaw, remoteRaw) {
  const local = sanitizePetState(localRaw);
  const remote = sanitizePetState(remoteRaw);
  const newer = remote.revision > local.revision ? remote : local;

  // Połącz gwiazdki przez Math.max na każdym (gameId, level)
  const mergedStars = cloneDeep(local.stars);
  for (const [gId, lvlMap] of Object.entries(remote.stars)) {
    if (!mergedStars[gId]) mergedStars[gId] = {};
    for (const [lvl, st] of Object.entries(lvlMap)) {
      mergedStars[gId][lvl] = Math.max(mergedStars[gId][lvl] || 0, st || 0);
    }
  }

  // Połącz najlepsze rekordy PB
  const mergedBest = cloneDeep(local.bestScores);
  for (const [gId, rec] of Object.entries(remote.bestScores)) {
    const prev = mergedBest[gId];
    if (!prev) {
      mergedBest[gId] = cloneDeep(rec);
    } else {
      mergedBest[gId] = {
        score: Math.max(prev.score || 0, rec.score || 0),
        accuracyPct: Math.max(prev.accuracyPct || 0, rec.accuracyPct || 0),
        maxCombo: Math.max(prev.maxCombo || 0, rec.maxCombo || 0),
        bestRtMs: prev.bestRtMs && rec.bestRtMs
          ? Math.min(prev.bestRtMs, rec.bestRtMs)
          : (prev.bestRtMs || rec.bestRtMs || null)
      };
    }
  }

  const maxXp = Math.max(local.xp, remote.xp);
  const today = getTodayKey();
  const daily = (local.daily.date === today && remote.daily.date === today)
    ? {
        ...newer.daily,
        playSec: Math.max(local.daily.playSec, remote.daily.playSec),
        bonusLimitMin: Math.max(local.daily.bonusLimitMin, remote.daily.bonusLimitMin),
        sinceBreakSec: Math.min(local.daily.sinceBreakSec, remote.daily.sinceBreakSec),
        breaksCompleted: Math.max(local.daily.breaksCompleted, remote.daily.breaksCompleted),
        roundsToday: Math.max(local.daily.roundsToday, remote.daily.roundsToday),
        gamesPlayedToday: [...new Set([...local.daily.gamesPlayedToday, ...remote.daily.gamesPlayedToday])],
        fusionCaughtToday: Math.max(local.daily.fusionCaughtToday, remote.daily.fusionCaughtToday),
        highAccRoundsToday: Math.max(local.daily.highAccRoundsToday, remote.daily.highAccRoundsToday),
        starsEarnedToday: Math.max(local.daily.starsEarnedToday, remote.daily.starsEarnedToday),
        petInteractionsToday: Math.max(local.daily.petInteractionsToday, remote.daily.petInteractionsToday),
        missionsClaimed: [...new Set([...local.daily.missionsClaimed, ...remote.daily.missionsClaimed])],
        chestsClaimed: [...new Set([...local.daily.chestsClaimed, ...remote.daily.chestsClaimed])]
      }
    : newer.daily;

  return sanitizePetState({
    ...newer,
    revision: Math.max(local.revision, remote.revision),
    xp: maxXp,
    level: calcLevelFromXp(maxXp),
    emeralds: Math.max(local.emeralds, remote.emeralds),
    houseLevel: Math.max(local.houseLevel, remote.houseLevel),
    streakDays: Math.max(local.streakDays, remote.streakDays),
    totalPlaySec: Math.max(local.totalPlaySec, remote.totalPlaySec),
    totalRounds: Math.max(local.totalRounds, remote.totalRounds),
    daily,
    stars: mergedStars,
    bestScores: mergedBest,
    islandChestsClaimed: [...new Set([...local.islandChestsClaimed, ...remote.islandChestsClaimed])],
    claimedLevelRewards: [...new Set([...local.claimedLevelRewards, ...remote.claimedLevelRewards])],
    ownedItems: [...new Set([...local.ownedItems, ...remote.ownedItems])],
    badges: [...new Set([...local.badges, ...remote.badges])]
  });
}

// --- Pomocniki gwiazdek, odblokowywania poziomów 1–10 i limitu 30 min ---

export function getGameStars(petState, gameId) {
  const map = (petState?.stars && petState.stars[gameId]) || {};
  let total = 0;
  for (let l = 1; l <= 10; l += 1) {
    total += Math.round(clamp(map[String(l)], 0, 3, 0));
  }
  return { total, max: 30, levels: map };
}

export function getTotalStars(petState) {
  if (!petState?.stars) return 0;
  let sum = 0;
  for (const lvlMap of Object.values(petState.stars)) {
    if (!lvlMap || typeof lvlMap !== 'object') continue;
    for (let l = 1; l <= 10; l += 1) {
      sum += Math.round(clamp(lvlMap[String(l)], 0, 3, 0));
    }
  }
  return sum;
}

/**
 * Na start otwarte Poziomy 1–3; zdobycie >= 1 gwiazdki na poziomie N otwiera N+1 (do 10).
 */
export function getMaxUnlockedLevel(petState, gameId, unlockAll = false) {
  if (unlockAll) return 10;
  const map = (petState?.stars && petState.stars[gameId]) || {};
  let unlocked = 3;
  for (let lvl = 3; lvl < 10; lvl += 1) {
    if ((map[String(lvl)] || 0) >= 1) {
      unlocked = Math.max(unlocked, lvl + 1);
    }
  }
  return Math.round(clamp(unlocked, 3, 10, 3));
}

/**
 * Zwraca status dziennego limitu (domyślnie 30 min = 1800 s) i przerwy 20-20-20 (co 300 s).
 */
export function getDailyLimitStatus(petState = loadPetState(), parentConfig = loadParentConfig()) {
  const playedSec = Math.max(0, petState.daily?.playSec || 0);
  const totalLimitMin = parentConfig.dailyLimitMin + (petState.daily?.bonusLimitMin || 0);
  const limitSec = totalLimitMin * 60;
  const remainingSec = Math.max(0, limitSec - playedSec);
  const sinceBreakSec = Math.max(0, petState.daily?.sinceBreakSec || 0);
  const breakIntervalSec = parentConfig.breakIntervalSec || 300;

  return {
    playedSec,
    limitSec,
    totalLimitMin,
    remainingSec,
    pct: limitSec > 0 ? Math.min(100, Math.round((playedSec / limitSec) * 100)) : 100,
    reached: playedSec >= limitSec,
    sinceBreakSec,
    breakIntervalSec,
    needsBreak202020: sinceBreakSec >= breakIntervalSec
  };
}

/**
 * Zapisuje progres po ukończonej, aktywnej rundzie (XP, Szmaragdy, 1–3 Gwiazdki, PB, czas dzienny).
 */
export function recordCompletedRoundProgress(summary) {
  const state = loadPetState();
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  const gameId = String(summary.gameId || 'unknown');
  const level = Math.round(clamp(summary.level, 1, 10, 1));
  const durationSec = Math.max(1, Math.round(Number(summary.durationSec) || 45));
  const hits = Math.max(0, Math.floor(Number(summary.hits) || 0));
  const fusionHits = Math.max(0, Math.floor(Number(summary.fusionHits) || 0));
  const accuracyPct = Math.round(clamp(summary.accuracyPct, 0, 100, 0));
  const starsEarned = Math.round(clamp(summary.starsEarned, 0, 3, 0));

  // XP bez frustracji: baza +30 XP za sam wysiłek + bonus za trafienia i Gwiazdy Fuzji
  const xpGain = 30 + Math.min(40, Math.floor(hits * 0.8)) + fusionHits * 5 + starsEarned * 5;
  const emeraldGain = 10 + starsEarned * 6 + fusionHits * 2;

  const levelBefore = state.level;
  state.xp += xpGain;
  state.level = calcLevelFromXp(state.xp);
  state.emeralds += emeraldGain;
  state.mood = Math.min(100, state.mood + 6);
  state.totalPlaySec += durationSec;
  state.totalRounds += 1;

  // Seria dni (streak)
  if (state.lastPlayedDate !== today) {
    state.streakDays = state.lastPlayedDate === yesterday ? state.streakDays + 1 : 1;
    state.lastPlayedDate = today;
  }

  // Liczniki dzienne
  state.daily.playSec += durationSec;
  state.daily.sinceBreakSec += durationSec;
  state.daily.roundsToday += 1;
  if (!state.daily.gamesPlayedToday.includes(gameId)) {
    state.daily.gamesPlayedToday.push(gameId);
  }
  state.daily.fusionCaughtToday += fusionHits;
  if (accuracyPct >= 80) state.daily.highAccRoundsToday += 1;

  // Gwiazdki na poziomie (nigdy się nie traci: Math.max)
  if (!state.stars[gameId]) state.stars[gameId] = {};
  const prevStars = state.stars[gameId][String(level)] || 0;
  const bestStars = Math.max(prevStars, starsEarned);
  const newStarsDelta = Math.max(0, bestStars - prevStars);
  state.stars[gameId][String(level)] = bestStars;
  state.daily.starsEarnedToday += starsEarned;

  // Rekordy PB
  const prevBest = state.bestScores[gameId] || { score: 0, accuracyPct: 0, maxCombo: 0, bestRtMs: null };
  const rtMs = Number(summary.medianReactionMs || summary.avgReactionMs) || null;
  state.bestScores[gameId] = {
    score: Math.max(prevBest.score || 0, Number(summary.score) || 0),
    accuracyPct: Math.max(prevBest.accuracyPct || 0, accuracyPct),
    maxCombo: Math.max(prevBest.maxCombo || 0, Number(summary.maxCombo) || 0),
    bestRtMs: prevBest.bestRtMs && rtMs ? Math.min(prevBest.bestRtMs, rtMs) : (prevBest.bestRtMs || rtMs)
  };

  const saved = savePetState(state, true);
  return {
    petState: saved,
    xpGain,
    emeraldGain,
    levelBefore,
    levelAfter: saved.level,
    leveledUp: saved.level > levelBefore,
    starsEarned,
    newStarsDelta
  };
}

/**
 * Zaliczenie 20-sekundowej przerwy 20-20-20 (zeruje licznik 5 min + nagroda za dbanie o oczy).
 */
export function recordBreak202020() {
  const state = loadPetState();
  state.daily.sinceBreakSec = 0;
  state.daily.breaksCompleted += 1;
  state.xp += 10;
  state.level = calcLevelFromXp(state.xp);
  state.emeralds += 5;
  return savePetState(state, true);
}

/**
 * Dodatkowy czas dzienny przyznany przez Rodzica (po PIN-ie) wyłącznie na dzisiaj.
 */
export function addBonusDailyMinutes(minutes = 10) {
  const state = loadPetState();
  state.daily.bonusLimitMin = Math.round(clamp(state.daily.bonusLimitMin + minutes, 0, 60, 0));
  return savePetState(state, true);
}

// ============================================================================
// 5. STAN INTERFEJSU, KONFIGURACJA CHMURY I PEŁNA KOPIA ZAPASOWA
// ============================================================================

export function loadUiState() {
  const saved = safeGet(KEYS.UI_STATE, null);
  const src = saved && typeof saved === 'object' ? saved : {};
  return {
    lastGameId: typeof src.lastGameId === 'string' ? src.lastGameId : 'catcher',
    lastIsland: Math.round(clamp(src.lastIsland, 1, 4, 1)),
    lastLevelByGame: src.lastLevelByGame && typeof src.lastLevelByGame === 'object' ? src.lastLevelByGame : {}
  };
}

export function saveUiState(patch) {
  const current = loadUiState();
  const next = {
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {})
  };
  next.lastIsland = Math.round(clamp(next.lastIsland, 1, 4, 1));
  safeSet(KEYS.UI_STATE, next);
  return next;
}

export function loadCloudConfig() {
  const saved = safeGet(KEYS.CLOUD_CFG, null);
  const src = saved && typeof saved === 'object' ? saved : {};
  return {
    url: typeof src.url === 'string' ? src.url.trim() : '',
    anonKey: typeof src.anonKey === 'string' ? src.anonKey.trim() : '',
    email: typeof src.email === 'string' ? src.email.trim() : '',
    accessToken: typeof src.accessToken === 'string' ? src.accessToken : '',
    refreshToken: typeof src.refreshToken === 'string' ? src.refreshToken : '',
    tokenExpiresAt: Number(src.tokenExpiresAt) || 0,
    lastSyncAt: typeof src.lastSyncAt === 'string' ? src.lastSyncAt : null
  };
}

export function saveCloudConfig(patch) {
  const current = loadCloudConfig();
  const next = {
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {})
  };
  safeSet(KEYS.CLOUD_CFG, next);
  return next;
}

/**
 * Tworzy pełną lokalną kopię zapasową JSON (bez haseł i tokenów logowania).
 */
export function exportFullBackup() {
  const parent = loadParentConfig();
  const { parentPin: _omitPin, ...safeParent } = parent;
  return {
    schemaVersion: '3.1',
    exportedAt: new Date().toISOString(),
    deviceCalibration: loadDeviceCalibration(),
    parentConfig: safeParent,
    petState: loadPetState(),
    sessions: loadSessions()
  };
}
