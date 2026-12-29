/**
 * Królestwo Leny — Pamięć lokalna, konfiguracja i stan świata (v7.2: Dropy, Sztuczki, Ogródek, Mebelki, Puzzle, Puchar)
 * Krok 13.1 | Zero zmian SQL w Supabase (100% wsteczna kompatybilność)
 */

export const STORAGE_LIMITS = Object.freeze({
  MAX_SYNCED_SESSIONS: 150,
  MIN_CONTRAST: 20, MAX_CONTRAST: 100,
  MIN_LEVEL: 1, MAX_LEVEL: 10,
  MIN_PX_PER_MM: 2, MAX_PX_PER_MM: 25,
  MIN_SIZE_MULT: 0.7, MAX_SIZE_MULT: 2.2,
  MIN_DAILY_MIN: 5, MAX_DAILY_MIN: 90,
  MIN_PATCH_DAILY_MIN: 5, MAX_PATCH_DAILY_MIN: 45,
  MIN_GAMMA: 1.6, MAX_GAMMA: 2.6,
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

export const PL_KEYS = Object.freeze([
  'gabor', 'flankers', 'crowding', 'vernier', 'hunt',
  'mot', 'contour', 'motion', 'reading'
]);

export const WEEK_STICKERS = Object.freeze(['⭐', '💎', '🦋', '🌈', '🌸', '🦄', '👑']);
export const TRICK_IDS = Object.freeze(['spin', 'flip', 'dance', 'wink_heart', 'juggle']);
export const PLANT_SPECIES = Object.freeze(['star_rose', 'crystal_lotus', 'rainbow_sunflower', 'space_cactus']);
export const ROOM_DECOR_IDS = Object.freeze(['decor_pillow', 'decor_bear', 'decor_lamp', 'decor_shelf', 'decor_poster', 'decor_plant']);
export const POSTCARD_IDS = Object.freeze(['space_rocket', 'coral_reef', 'royal_ball', 'star_meadow']);

const MAGIC_TREAT_IDS = Object.freeze(['rainbow_cupcake', 'star_cocktail', 'golden_berry']);
const ROOM_THEMES = Object.freeze(['lavender', 'sakura', 'sky', 'mint', 'royal']);
const EVENT_KINDS = Object.freeze(['glasses', 'tape', 'visit', 'other']);
const memStore = new Map();

export function clamp(val, min, max, fallback = min) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return n < min ? min : (n > max ? max : n);
}

export function getTodayKey(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}

function getYesterdayKey(dateObj = new Date()) {
  return getTodayKey(new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() - 1, 12, 0, 0));
}

function shiftDateKey(baseDateKey, addDays) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(baseDateKey || ''));
  if (!m) return '';
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(addDays || 0), 12, 0, 0);
  return getTodayKey(dt);
}

export function getMondayWeekKey(dateObj = new Date()) {
  const d = dateObj.getDay();
  const offset = d === 0 ? -6 : 1 - d;
  return getTodayKey(new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() + offset, 12, 0, 0));
}

export function getWeekdayIndexMon0(dateObj = new Date()) {
  const d = dateObj.getDay();
  return d === 0 ? 6 : d - 1;
}

export function safeGet(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw);
  } catch { /* fallback RAM */ }
  if (memStore.has(key)) {
    try { return JSON.parse(memStore.get(key)); } catch { return fallback; }
  }
  return fallback;
}

export function safeSet(key, value) {
  let serialized = '';
  try { serialized = JSON.stringify(value); } catch { return false; }
  memStore.set(key, serialized);
  try { window.localStorage.setItem(key, serialized); return true; } catch { return false; }
}

function cloneDeep(obj) { return JSON.parse(JSON.stringify(obj)); }

function minPositive(a, b) {
  const na = Number(a); const nb = Number(b);
  const okA = Number.isFinite(na) && na > 0;
  const okB = Number.isFinite(nb) && nb > 0;
  if (okA && okB) return Math.min(na, nb);
  return okA ? na : (okB ? nb : null);
}

function createEmptyPlThresholds() {
  const out = {};
  for (const k of PL_KEYS) out[k] = null;
  return out;
}

function sanitizePlThresholds(raw) {
  const out = createEmptyPlThresholds();
  if (!raw || typeof raw !== 'object') return out;
  for (const k of PL_KEYS) {
    const v = Number(raw[k]);
    out[k] = Number.isFinite(v) && v > 0 ? Number(v.toFixed(2)) : null;
  }
  return out;
}

function sanitizeMagicTreats(raw) {
  const out = { rainbow_cupcake: 0, star_cocktail: 0, golden_berry: 0 };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of MAGIC_TREAT_IDS) {
    out[k] = Math.max(0, Math.min(99, Math.floor(Number(raw[k]) || 0)));
  }
  return out;
}

function sanitizeWeeklyCalendar(raw) {
  const curWeek = getMondayWeekKey();
  if (!raw || typeof raw !== 'object' || raw.weekKey !== curWeek) {
    return { weekKey: curWeek, days: [], chestClaimed: false };
  }
  const days = Array.isArray(raw.days)
    ? [...new Set(raw.days.map((n) => Math.round(Number(n))).filter((n) => n >= 0 && n <= 6))].sort((a, b) => a - b)
    : [];
  return { weekKey: curWeek, days, chestClaimed: Boolean(raw.chestClaimed) };
}

function sanitizeFamilyCup(raw) {
  const curWeek = getMondayWeekKey();
  if (!raw || typeof raw !== 'object' || raw.weekKey !== curWeek) {
    return { weekKey: curWeek, lenaWins: 0, parentWins: 0 };
  }
  return {
    weekKey: curWeek,
    lenaWins: Math.max(0, Math.min(99, Math.floor(Number(raw.lenaWins) || 0))),
    parentWins: Math.max(0, Math.min(99, Math.floor(Number(raw.parentWins) || 0)))
  };
}

function sanitizeStickerAlbum(raw, weeklyCalendar = null) {
  const byDate = new Map();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const date = String(item.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      byDate.set(date, {
        date,
        ico: String(item.ico || '⭐').slice(0, 6),
        mode: item.mode === 'patch' ? 'patch' : 'dichoptic',
        holo: Boolean(item.holo)
      });
    }
  }
  if (weeklyCalendar?.weekKey && Array.isArray(weeklyCalendar.days)) {
    const today = getTodayKey();
    for (const dIdx of weeklyCalendar.days) {
      const date = shiftDateKey(weeklyCalendar.weekKey, dIdx);
      if (date && date <= today && !byDate.has(date)) {
        byDate.set(date, { date, ico: WEEK_STICKERS[dIdx] || '⭐', mode: 'dichoptic', holo: dIdx === 4 || dIdx === 6 });
      }
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-120);
}

function sanitizePendingDrops(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const d of raw) {
    if (!d || typeof d !== 'object' || !d.id) continue;
    out.push({
      id: String(d.id).slice(0, 50),
      level: Math.round(clamp(d.level, 1, 10, 1)),
      stars: Math.round(clamp(d.stars, 0, 3, 1)),
      isPlGame: Boolean(d.isPlGame),
      plLocks: Math.round(clamp(d.plLocks, 0, 5, 0)),
      therapyMode: d.therapyMode === 'patch' ? 'patch' : 'dichoptic',
      createdAt: Number(d.createdAt) || Date.now()
    });
  }
  return out.slice(-8);
}

function sanitizeGardenPlant(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const species = PLANT_SPECIES.includes(src.species) ? src.species : PLANT_SPECIES[0];
  const blooms = Array.isArray(src.blooms) ? src.blooms.filter((b) => PLANT_SPECIES.includes(b)).slice(-40) : [];
  return {
    species,
    stage: Math.round(clamp(src.stage, 0, 3, 0)),
    waterDrops: Math.round(clamp(src.waterDrops, 0, 30, 1)),
    blooms
  };
}

function sanitizeRoomDecors(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const unlocked = Array.isArray(src.unlocked) && src.unlocked.length > 0
    ? [...new Set(src.unlocked.filter((id) => ROOM_DECOR_IDS.includes(id)))]
    : ['decor_pillow'];
  if (!unlocked.includes('decor_pillow')) unlocked.push('decor_pillow');

  const rawPlaced = Array.isArray(src.placed) ? src.placed : [{ id: 'decor_pillow', room: 'sleep', xPct: 24, yPct: 68 }];
  const placed = [];
  const seen = new Set();
  for (const p of rawPlaced) {
    if (!p || !ROOM_DECOR_IDS.includes(p.id) || !unlocked.includes(p.id)) continue;
    const key = `${p.room || 'play'}:${p.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    placed.push({
      id: p.id,
      room: ['kitchen', 'bath', 'sleep', 'play'].includes(p.room) ? p.room : 'play',
      xPct: Math.round(clamp(p.xPct, 10, 90, 24)),
      yPct: Math.round(clamp(p.yPct, 24, 78, 66))
    });
  }
  return { unlocked, placed: placed.slice(0, 14) };
}

function sanitizePuzzlePostcard(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const completed = Array.isArray(src.completed) ? [...new Set(src.completed.filter((id) => POSTCARD_IDS.includes(id)))] : [];
  return {
    index: Math.max(0, Math.floor(Number(src.index) || 0)) % POSTCARD_IDS.length,
    tiles: Math.round(clamp(src.tiles, 0, 9, 0)),
    completed
  };
}

function sanitizeClinicalEvents(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(); const out = [];
  for (const ev of raw) {
    if (!ev || typeof ev !== 'object' || !ev.id || !ev.date || !ev.label) continue;
    const id = String(ev.id).slice(0, 60);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, date: String(ev.date).slice(0, 10), label: String(ev.label).trim().slice(0, 80), kind: EVENT_KINDS.includes(ev.kind) ? ev.kind : 'other' });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return out.slice(-40);
}

function createEmptyAdventures() {
  return { dichoptic: { completed: [], bonusClaimed: false }, patch: { completed: [], bonusClaimed: false } };
}

function sanitizeAdventures(raw) {
  const def = createEmptyAdventures();
  if (!raw || typeof raw !== 'object') return def;
  const cleanOne = (o) => ({ completed: Array.isArray(o?.completed) ? [...new Set(o.completed.map(String))] : [], bonusClaimed: Boolean(o?.bonusClaimed) });
  return { dichoptic: cleanOne(raw.dichoptic), patch: cleanOne(raw.patch) };
}

// ============================================================================
// 1. PROFILE KOLORÓW, KARTA 8,5 CM I GAMMA (WYŁĄCZNIE LOKALNE PER URZĄDZENIE!)
// ============================================================================

export const DEFAULT_PROFILES = Object.freeze([
  { id: 'main-calibrated', name: 'Mój główny profil (Skalibrowany)', bgMode: 'dark', bgAntiCrosstalk: 6, leftGreen: { r: 0, g: 28, b: 10, luminance: 100 }, rightRed: { r: 89, g: 0, b: 0, luminance: 95 }, builtin: true },
  { id: 'home-light', name: 'Okulary domowe (Jasne)', bgMode: 'light', bgAntiCrosstalk: 8, leftGreen: { r: 248, g: 35, b: 35, luminance: 100 }, rightRed: { r: 25, g: 242, b: 210, luminance: 95 }, builtin: true },
  { id: 'desk-monitor', name: 'Monitor biurko', bgMode: 'dark', bgAntiCrosstalk: 8, leftGreen: { r: 0, g: 42, b: 12, luminance: 100 }, rightRed: { r: 105, g: 0, b: 0, luminance: 95 }, builtin: true },
  { id: 'tablet-lcd', name: 'Tablet', bgMode: 'dark', bgAntiCrosstalk: 10, leftGreen: { r: 0, g: 48, b: 14, luminance: 100 }, rightRed: { r: 115, g: 0, b: 0, luminance: 95 }, builtin: true },
  { id: 'phone-oled', name: 'Telefon OLED', bgMode: 'dark', bgAntiCrosstalk: 4, leftGreen: { r: 0, g: 32, b: 10, luminance: 100 }, rightRed: { r: 92, g: 0, b: 0, luminance: 95 }, builtin: true }
]);

function sanitizeChannel(ch, def) {
  const src = ch && typeof ch === 'object' ? ch : def;
  return { r: Math.round(clamp(src.r, 0, 255, def.r)), g: Math.round(clamp(src.g, 0, 255, def.g)), b: Math.round(clamp(src.b, 0, 255, def.b)), luminance: Math.round(clamp(src.luminance, 10, 100, def.luminance)) };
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
  return { activeProfileId: 'main-calibrated', profiles: cloneDeep(DEFAULT_PROFILES), pxPerMm: 3.78, cardCalibrated: false, gamma: 2.2, gammaCalibrated: false, previewMode: 'anaglyph' };
}

export function loadDeviceCalibration() {
  const def = createDefaultDeviceCalibration();
  const saved = safeGet(KEYS.DEVICE_CAL, null);
  if (!saved || typeof saved !== 'object') return def;
  const rawProfiles = Array.isArray(saved.profiles) && saved.profiles.length > 0 ? saved.profiles : def.profiles;
  const sanitizedProfiles = rawProfiles.map((p) => sanitizeProfile(p, DEFAULT_PROFILES.find((b) => b.id === p?.id) || DEFAULT_PROFILES[0]));
  if (!sanitizedProfiles.some((p) => p.id === 'main-calibrated')) sanitizedProfiles.unshift(cloneDeep(DEFAULT_PROFILES[0]));
  const allowedPreviews = ['anaglyph', 'sim-left', 'sim-right', 'contrast-mask', 'patch'];
  return {
    activeProfileId: sanitizedProfiles.some((p) => p.id === saved.activeProfileId) ? saved.activeProfileId : 'main-calibrated',
    profiles: sanitizedProfiles,
    pxPerMm: Number(clamp(saved.pxPerMm, STORAGE_LIMITS.MIN_PX_PER_MM, STORAGE_LIMITS.MAX_PX_PER_MM, 3.78).toFixed(3)),
    cardCalibrated: Boolean(saved.cardCalibrated),
    gamma: Number(clamp(saved.gamma, STORAGE_LIMITS.MIN_GAMMA, STORAGE_LIMITS.MAX_GAMMA, 2.2).toFixed(2)),
    gammaCalibrated: Boolean(saved.gammaCalibrated),
    previewMode: allowedPreviews.includes(saved.previewMode) ? saved.previewMode : 'anaglyph'
  };
}

export function saveDeviceCalibration(patch) {
  safeSet(KEYS.DEVICE_CAL, { ...loadDeviceCalibration(), ...(patch && typeof patch === 'object' ? patch : {}) });
  return loadDeviceCalibration();
}

export function getActiveProfile() {
  const cal = loadDeviceCalibration();
  return cal.profiles.find((p) => p.id === cal.activeProfileId) || cal.profiles[0];
}

export function upsertColorProfile(profile) {
  const cal = loadDeviceCalibration(); const clean = sanitizeProfile(profile, DEFAULT_PROFILES[0]);
  const idx = cal.profiles.findIndex((p) => p.id === clean.id);
  if (idx >= 0) cal.profiles[idx] = clean; else cal.profiles.push(clean);
  cal.activeProfileId = clean.id; return saveDeviceCalibration(cal);
}

export function deleteColorProfile(profileId) {
  if (profileId === 'main-calibrated') return loadDeviceCalibration();
  const cal = loadDeviceCalibration(); cal.profiles = cal.profiles.filter((p) => p.id !== profileId);
  if (cal.activeProfileId === profileId) cal.activeProfileId = 'main-calibrated';
  return saveDeviceCalibration(cal);
}

export function resetDeviceCalibration() { const def = createDefaultDeviceCalibration(); safeSet(KEYS.DEVICE_CAL, def); return def; }

// ============================================================================
// 2. USTAWIENIA RODZICA
// ============================================================================

export const DEFAULT_PARENT_CONFIG = Object.freeze({
  rightEyeContrast: 60, dailyLimitMin: 30, patchDailyLimitMin: 20, totalScreenWarnMin: 45,
  allowSelfModeSwitch: true, adaptivePouOptics: true, breakIntervalSec: 300, roundDurationSec: 45,
  autoBalance: false, scaleTargetContrast: true, allowRoleRotation: false, rolesSwapped: false,
  requireFourShapeTest: true, testMode: false, unlockAllLevels: false, parentPin: '1234', updatedAt: null
});

function sanitizeParentConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowRot = Boolean(src.allowRoleRotation);
  const pinStr = String(src.parentPin ?? DEFAULT_PARENT_CONFIG.parentPin).replace(/\D/g, '').slice(0, 4);
  return {
    rightEyeContrast: Math.round(clamp(src.rightEyeContrast, STORAGE_LIMITS.MIN_CONTRAST, STORAGE_LIMITS.MAX_CONTRAST, 60)),
    dailyLimitMin: Math.round(clamp(src.dailyLimitMin, STORAGE_LIMITS.MIN_DAILY_MIN, STORAGE_LIMITS.MAX_DAILY_MIN, 30)),
    patchDailyLimitMin: Math.round(clamp(src.patchDailyLimitMin, STORAGE_LIMITS.MIN_PATCH_DAILY_MIN, STORAGE_LIMITS.MAX_PATCH_DAILY_MIN, 20)),
    totalScreenWarnMin: Math.round(clamp(src.totalScreenWarnMin, 20, 90, 45)),
    allowSelfModeSwitch: src.allowSelfModeSwitch !== undefined ? Boolean(src.allowSelfModeSwitch) : true,
    adaptivePouOptics: src.adaptivePouOptics !== undefined ? Boolean(src.adaptivePouOptics) : true,
    breakIntervalSec: Math.round(clamp(src.breakIntervalSec, 120, 900, 300)),
    roundDurationSec: Math.round(clamp(src.roundDurationSec, 20, 120, 45)),
    autoBalance: Boolean(src.autoBalance),
    scaleTargetContrast: src.scaleTargetContrast !== undefined ? Boolean(src.scaleTargetContrast) : true,
    allowRoleRotation: allowRot, rolesSwapped: allowRot ? Boolean(src.rolesSwapped) : false,
    requireFourShapeTest: src.requireFourShapeTest !== undefined ? Boolean(src.requireFourShapeTest) : true,
    testMode: Boolean(src.testMode), unlockAllLevels: Boolean(src.unlockAllLevels),
    parentPin: pinStr.length === 4 ? pinStr : DEFAULT_PARENT_CONFIG.parentPin,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : null
  };
}

export function loadParentConfig() { return sanitizeParentConfig(safeGet(KEYS.PARENT_CFG, null)); }

export function saveParentConfig(patch) {
  const next = sanitizeParentConfig({ ...loadParentConfig(), ...(patch && typeof patch === 'object' ? patch : {}), updatedAt: new Date().toISOString() });
  safeSet(KEYS.PARENT_CFG, next); return next;
}

export function getCloudSyncableParentConfig() {
  const cfg = loadParentConfig();
  return { right_eye_contrast: cfg.rightEyeContrast, daily_limit_min: cfg.dailyLimitMin, auto_balance: cfg.autoBalance, scale_target_contrast: cfg.scaleTargetContrast, allow_role_rotation: cfg.allowRoleRotation, updated_at: cfg.updatedAt || new Date().toISOString() };
}

export function applyRemoteParentConfig(remote) {
  if (!remote || typeof remote !== 'object') return loadParentConfig();
  const c = loadParentConfig();
  return saveParentConfig({ rightEyeContrast: remote.right_eye_contrast ?? c.rightEyeContrast, dailyLimitMin: remote.daily_limit_min ?? c.dailyLimitMin, autoBalance: remote.auto_balance ?? c.autoBalance, scaleTargetContrast: remote.scale_target_contrast ?? c.scaleTargetContrast, allowRoleRotation: remote.allow_role_rotation ?? c.allowRoleRotation });
}

// ============================================================================
// 3. HISTORIA SESJI + KOLEJKA OFFLINE
// ============================================================================

function trimSessionsWindow(sessions) {
  if (!Array.isArray(sessions)) return [];
  const unsynced = []; const synced = [];
  for (const s of sessions) { if (!s || !s.id) continue; if (s.synced === true) synced.push(s); else unsynced.push(s); }
  synced.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  const combined = [...unsynced, ...synced.slice(0, STORAGE_LIMITS.MAX_SYNCED_SESSIONS)];
  combined.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  return combined;
}

export function loadSessions() { const r = safeGet(KEYS.SESSIONS, []); return Array.isArray(r) ? r : []; }

export function saveSession(session) {
  if (!session || !session.id) return false;
  const list = loadSessions(); const idx = list.findIndex((it) => it.id === session.id);
  const record = { ...session, patientTag: 'corka_8', therapyMode: session.therapyMode === 'patch' ? 'patch' : 'dichoptic', level: Math.round(clamp(session.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)), starsEarned: Math.round(clamp(session.starsEarned, 0, 3, 0)), fatigue: Math.round(clamp(session.fatigue, 1, 5, 1)), synced: Boolean(session.synced) };
  if (idx >= 0) list[idx] = record; else list.unshift(record);
  return safeSet(KEYS.SESSIONS, trimSessionsWindow(list));
}

export function updateSession(id, patch) {
  if (!id || !patch || typeof patch !== 'object') return null;
  const list = loadSessions(); const idx = list.findIndex((s) => s.id === id);
  if (idx < 0) return null;
  const updated = { ...list[idx], ...patch };
  if (patch.fatigue !== undefined) updated.fatigue = Math.round(clamp(patch.fatigue, 1, 5, 1));
  list[idx] = updated; safeSet(KEYS.SESSIONS, trimSessionsWindow(list)); return updated;
}

export function getUnsyncedSessions() { return loadSessions().filter((s) => s && s.synced !== true); }

export function markSessionsSynced(ids) {
  if (!Array.isArray(ids) || !ids.length) return;
  const set = new Set(ids);
  safeSet(KEYS.SESSIONS, trimSessionsWindow(loadSessions().map((s) => (set.has(s.id) ? { ...s, synced: true } : s))));
}

// ============================================================================
// 4. STAN ŚWIATA + DROPY + SZTUCZKI + OGRÓDEK + PUZZLE + PUCHAR RODZINY
// ============================================================================

export function xpNeededForLevel(lvl) { return 75 + (Math.round(clamp(lvl, 1, STORAGE_LIMITS.MAX_PET_LEVEL, 1)) - 1) * 25; }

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
    adventures: createEmptyAdventures(), missionsClaimed: [], chestsClaimed: []
  };
}

export function createDefaultPetState() {
  return {
    id: 'corka_8', revision: 0, updatedAt: new Date().toISOString(),
    petName: 'Mruczek', species: 'cat', furColor: 'cream', dayTimeTheme: 'sunset', roomTheme: 'lavender',
    xp: 0, level: 1, emeralds: 50, houseLevel: 1, mood: 100,
    hunger: 82, hygiene: 90, energy: 92, chubbiness: 28, weightKg: 4, dirtSpots: 0, poopCount: 0,
    isSleeping: false, lastNeedsTickAt: Date.now(), freeAppleDate: null,
    magicTreats: { rainbow_cupcake: 0, star_cocktail: 0, golden_berry: 0 },
    weeklyCalendar: sanitizeWeeklyCalendar(null),
    familyCup: sanitizeFamilyCup(null),
    stickerAlbum: [],
    pendingDrops: [],
    dropPityCount: 0,
    dropLegendPity: 0,
    totalDropsOpened: 0,
    unlockedTricks: ['spin'],
    gardenPlant: sanitizeGardenPlant(null),
    roomDecors: sanitizeRoomDecors(null),
    puzzlePostcard: sanitizePuzzlePostcard(null),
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
  const def = createDefaultPetState();
  const src = raw && typeof raw === 'object' ? raw : def;
  const today = getTodayKey();
  const xp = Math.max(0, Math.floor(Number(src.xp) || 0));
  const rawDaily = src.daily && typeof src.daily === 'object' ? src.daily : createEmptyDaily(today);

  const daily = rawDaily.date === today
    ? {
        ...createEmptyDaily(today), ...rawDaily, date: today,
        playSec: Math.max(0, Math.floor(Number(rawDaily.playSec) || 0)),
        patchPlaySec: Math.max(0, Math.floor(Number(rawDaily.patchPlaySec) || 0)),
        bonusLimitMin: Math.round(clamp(rawDaily.bonusLimitMin, 0, 60, 0)),
        patchBonusLimitMin: Math.round(clamp(rawDaily.patchBonusLimitMin, 0, 45, 0)),
        sinceBreakSec: Math.max(0, Math.floor(Number(rawDaily.sinceBreakSec) || 0)),
        breaksCompleted: Math.max(0, Math.floor(Number(rawDaily.breaksCompleted) || 0)),
        roundsToday: Math.max(0, Math.floor(Number(rawDaily.roundsToday) || 0)),
        dichopticRoundsToday: Math.max(0, Math.floor(Number(rawDaily.dichopticRoundsToday) || 0)),
        patchRoundsToday: Math.max(0, Math.floor(Number(rawDaily.patchRoundsToday) || 0)),
        plRoundsToday: Math.max(0, Math.floor(Number(rawDaily.plRoundsToday) || 0)),
        patchActionRoundsToday: Math.max(0, Math.floor(Number(rawDaily.patchActionRoundsToday) || 0)),
        gamesPlayedToday: Array.isArray(rawDaily.gamesPlayedToday) ? [...new Set(rawDaily.gamesPlayedToday)] : [],
        fusionCaughtToday: Math.max(0, Math.floor(Number(rawDaily.fusionCaughtToday) || 0)),
        highAccRoundsToday: Math.max(0, Math.floor(Number(rawDaily.highAccRoundsToday) || 0)),
        starsEarnedToday: Math.max(0, Math.floor(Number(rawDaily.starsEarnedToday) || 0)),
        petInteractionsToday: Math.max(0, Math.floor(Number(rawDaily.petInteractionsToday) || 0)),
        fedToday: Math.max(0, Math.floor(Number(rawDaily.fedToday) || 0)),
        washedToday: Math.max(0, Math.floor(Number(rawDaily.washedToday) || 0)),
        sleptToday: Math.max(0, Math.floor(Number(rawDaily.sleptToday) || 0)),
        ballBouncesToday: Math.max(0, Math.floor(Number(rawDaily.ballBouncesToday) || 0)),
        lowAttentionCountToday: Math.max(0, Math.floor(Number(rawDaily.lowAttentionCountToday) || 0)),
        patchCheckPassedAt: Math.max(0, Number(rawDaily.patchCheckPassedAt) || 0),
        surpriseDoneToday: Math.max(0, Math.floor(Number(rawDaily.surpriseDoneToday) || 0)),
        dropsEarnedToday: Math.max(0, Math.floor(Number(rawDaily.dropsEarnedToday) || 0)),
        mysteryBoxReady: Boolean(rawDaily.mysteryBoxReady),
        mysteryBoxOpened: Boolean(rawDaily.mysteryBoxOpened),
        adventures: sanitizeAdventures(rawDaily.adventures),
        missionsClaimed: Array.isArray(rawDaily.missionsClaimed) ? [...new Set(rawDaily.missionsClaimed)] : [],
        chestsClaimed: Array.isArray(rawDaily.chestsClaimed) ? [...new Set(rawDaily.chestsClaimed)] : []
      }
    : createEmptyDaily(today);

  const rawEq = src.equipped && typeof src.equipped === 'object' ? src.equipped : def.equipped;
  const rawPlDev = src.plBestByDevice && typeof src.plBestByDevice === 'object' ? src.plBestByDevice : {};
  const owned = Array.isArray(src.ownedItems) && src.ownedItems.length > 0 ? [...new Set(src.ownedItems)] : [...def.ownedItems];
  if (!owned.includes('room_lavender')) owned.push('room_lavender');

  const chubbiness = Math.round(clamp(src.chubbiness, 0, 100, 28));
  const fallbackWeight = Math.round(clamp(3 + (chubbiness - 15) / 12, 3, 12, 4));
  const weeklyCalendar = sanitizeWeeklyCalendar(src.weeklyCalendar);
  const stickerAlbum = sanitizeStickerAlbum(src.stickerAlbum, weeklyCalendar);
  const tricks = Array.isArray(src.unlockedTricks) && src.unlockedTricks.length > 0
    ? [...new Set(src.unlockedTricks.filter((t) => TRICK_IDS.includes(t)))]
    : ['spin'];
  if (!tricks.includes('spin')) tricks.unshift('spin');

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
    houseLevel: Math.round(clamp(src.houseLevel, 1, 4, 1)),
    mood: Math.round(clamp(src.mood, 40, 100, 100)),
    hunger: Math.round(clamp(src.hunger, 25, 100, 82)),
    hygiene: Math.round(clamp(src.hygiene, 25, 100, 90)),
    energy: Math.round(clamp(src.energy, 25, 100, 92)),
    chubbiness,
    weightKg: Math.round(clamp(src.weightKg, 3, 15, fallbackWeight)),
    dirtSpots: Math.round(clamp(src.dirtSpots, 0, 4, 0)),
    poopCount: Math.round(clamp(src.poopCount, 0, 3, 0)),
    isSleeping: Boolean(src.isSleeping),
    lastNeedsTickAt: Number.isFinite(Number(src.lastNeedsTickAt)) && Number(src.lastNeedsTickAt) > 0 ? Number(src.lastNeedsTickAt) : Date.now(),
    freeAppleDate: typeof src.freeAppleDate === 'string' ? src.freeAppleDate : null,
    magicTreats: sanitizeMagicTreats(src.magicTreats),
    weeklyCalendar,
    familyCup: sanitizeFamilyCup(src.familyCup),
    stickerAlbum,
    pendingDrops: sanitizePendingDrops(src.pendingDrops),
    dropPityCount: Math.max(0, Math.min(30, Math.floor(Number(src.dropPityCount) || 0))),
    dropLegendPity: Math.max(0, Math.min(30, Math.floor(Number(src.dropLegendPity) || 0))),
    totalDropsOpened: Math.max(0, Math.floor(Number(src.totalDropsOpened) || 0)),
    unlockedTricks: tricks,
    gardenPlant: sanitizeGardenPlant(src.gardenPlant),
    roomDecors: sanitizeRoomDecors(src.roomDecors),
    puzzlePostcard: sanitizePuzzlePostcard(src.puzzlePostcard),
    streakDays: Math.max(0, Math.floor(Number(src.streakDays) || 0)),
    lastPlayedDate: typeof src.lastPlayedDate === 'string' ? src.lastPlayedDate : null,
    totalPlaySec: Math.max(0, Math.floor(Number(src.totalPlaySec) || 0)),
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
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

export function loadPetState() { return sanitizePetState(safeGet(KEYS.PET_STATE, null)); }

export function savePetState(nextState, bumpRevision = true) {
  const clean = sanitizePetState(nextState);
  if (bumpRevision) clean.revision += 1;
  clean.updatedAt = new Date().toISOString();
  safeSet(KEYS.PET_STATE, clean);
  return clean;
}

export function mergePetStates(localRaw, remoteRaw) {
  const local = sanitizePetState(localRaw);
  const remote = sanitizePetState(remoteRaw);
  const newer = remote.revision > local.revision ? remote : local;

  const mergedStars = cloneDeep(local.stars);
  for (const [gId, lvlMap] of Object.entries(remote.stars)) {
    if (!mergedStars[gId]) mergedStars[gId] = {};
    for (const [lvl, st] of Object.entries(lvlMap)) mergedStars[gId][lvl] = Math.max(mergedStars[gId][lvl] || 0, st || 0);
  }

  const mergedBest = cloneDeep(local.bestScores);
  for (const [gId, rec] of Object.entries(remote.bestScores)) {
    const prev = mergedBest[gId];
    if (!prev) mergedBest[gId] = cloneDeep(rec);
    else mergedBest[gId] = { score: Math.max(prev.score || 0, rec.score || 0), accuracyPct: Math.max(prev.accuracyPct || 0, rec.accuracyPct || 0), maxCombo: Math.max(prev.maxCombo || 0, rec.maxCombo || 0), bestRtMs: prev.bestRtMs && rec.bestRtMs ? Math.min(prev.bestRtMs, rec.bestRtMs) : (prev.bestRtMs || rec.bestRtMs || null) };
  }

  const mergePl = (a, b) => { const out = createEmptyPlThresholds(); for (const k of PL_KEYS) out[k] = minPositive(a?.[k], b?.[k]); return out; };
  const mergeAdv = (a, b) => ({
    dichoptic: { completed: [...new Set([...(a?.dichoptic?.completed || []), ...(b?.dichoptic?.completed || [])])], bonusClaimed: Boolean(a?.dichoptic?.bonusClaimed || b?.dichoptic?.bonusClaimed) },
    patch: { completed: [...new Set([...(a?.patch?.completed || []), ...(b?.patch?.completed || [])])], bonusClaimed: Boolean(a?.patch?.bonusClaimed || b?.patch?.bonusClaimed) }
  });

  const curWeek = getMondayWeekKey();
  const weeklyCalendar = (local.weeklyCalendar.weekKey === curWeek && remote.weeklyCalendar.weekKey === curWeek)
    ? { weekKey: curWeek, days: [...new Set([...local.weeklyCalendar.days, ...remote.weeklyCalendar.days])].sort((a, b) => a - b), chestClaimed: Boolean(local.weeklyCalendar.chestClaimed || remote.weeklyCalendar.chestClaimed) }
    : newer.weeklyCalendar;

  const familyCup = (local.familyCup.weekKey === curWeek && remote.familyCup.weekKey === curWeek)
    ? { weekKey: curWeek, lenaWins: Math.max(local.familyCup.lenaWins, remote.familyCup.lenaWins), parentWins: Math.max(local.familyCup.parentWins, remote.familyCup.parentWins) }
    : newer.familyCup;

  // Zachowaj holo jeśli na którymkolwiek urządzeniu było true
  const albumMap = new Map();
  [...local.stickerAlbum, ...remote.stickerAlbum].forEach((st) => {
    const prev = albumMap.get(st.date);
    albumMap.set(st.date, prev ? { ...prev, holo: Boolean(prev.holo || st.holo) } : st);
  });
  const stickerAlbum = sanitizeStickerAlbum([...albumMap.values()], weeklyCalendar);

  const maxXp = Math.max(local.xp, remote.xp);
  const today = getTodayKey();
  const daily = (local.daily.date === today && remote.daily.date === today)
    ? {
        ...newer.daily,
        playSec: Math.max(local.daily.playSec, remote.daily.playSec),
        patchPlaySec: Math.max(local.daily.patchPlaySec, remote.daily.patchPlaySec),
        bonusLimitMin: Math.max(local.daily.bonusLimitMin, remote.daily.bonusLimitMin),
        patchBonusLimitMin: Math.max(local.daily.patchBonusLimitMin, remote.daily.patchBonusLimitMin),
        sinceBreakSec: Math.min(local.daily.sinceBreakSec, remote.daily.sinceBreakSec),
        breaksCompleted: Math.max(local.daily.breaksCompleted, remote.daily.breaksCompleted),
        roundsToday: Math.max(local.daily.roundsToday, remote.daily.roundsToday),
        dichopticRoundsToday: Math.max(local.daily.dichopticRoundsToday, remote.daily.dichopticRoundsToday),
        patchRoundsToday: Math.max(local.daily.patchRoundsToday, remote.daily.patchRoundsToday),
        plRoundsToday: Math.max(local.daily.plRoundsToday, remote.daily.plRoundsToday),
        patchActionRoundsToday: Math.max(local.daily.patchActionRoundsToday, remote.daily.patchActionRoundsToday),
        gamesPlayedToday: [...new Set([...local.daily.gamesPlayedToday, ...remote.daily.gamesPlayedToday])],
        fusionCaughtToday: Math.max(local.daily.fusionCaughtToday, remote.daily.fusionCaughtToday),
        highAccRoundsToday: Math.max(local.daily.highAccRoundsToday, remote.daily.highAccRoundsToday),
        starsEarnedToday: Math.max(local.daily.starsEarnedToday, remote.daily.starsEarnedToday),
        petInteractionsToday: Math.max(local.daily.petInteractionsToday, remote.daily.petInteractionsToday),
        fedToday: Math.max(local.daily.fedToday, remote.daily.fedToday),
        washedToday: Math.max(local.daily.washedToday, remote.daily.washedToday),
        sleptToday: Math.max(local.daily.sleptToday, remote.daily.sleptToday),
        ballBouncesToday: Math.max(local.daily.ballBouncesToday, remote.daily.ballBouncesToday),
        lowAttentionCountToday: Math.max(local.daily.lowAttentionCountToday, remote.daily.lowAttentionCountToday),
        patchCheckPassedAt: Math.max(local.daily.patchCheckPassedAt, remote.daily.patchCheckPassedAt),
        surpriseDoneToday: Math.max(local.daily.surpriseDoneToday, remote.daily.surpriseDoneToday),
        dropsEarnedToday: Math.max(local.daily.dropsEarnedToday, remote.daily.dropsEarnedToday),
        mysteryBoxReady: Boolean(local.daily.mysteryBoxReady || remote.daily.mysteryBoxReady),
        mysteryBoxOpened: Boolean(local.daily.mysteryBoxOpened || remote.daily.mysteryBoxOpened),
        adventures: mergeAdv(local.daily.adventures, remote.daily.adventures),
        missionsClaimed: [...new Set([...local.daily.missionsClaimed, ...remote.daily.missionsClaimed])],
        chestsClaimed: [...new Set([...local.daily.chestsClaimed, ...remote.daily.chestsClaimed])]
      }
    : newer.daily;

  const mergeTests = (a, b) => {
    const map = new Map(); [...(a || []), ...(b || [])].forEach((t) => { if (t?.timestamp) map.set(t.timestamp, t); });
    return [...map.values()].sort((x, y) => String(x.timestamp).localeCompare(String(y.timestamp))).slice(-30);
  };

  return sanitizePetState({
    ...newer,
    revision: Math.max(local.revision, remote.revision),
    xp: maxXp, level: calcLevelFromXp(maxXp),
    emeralds: Math.max(local.emeralds, remote.emeralds),
    houseLevel: Math.max(local.houseLevel, remote.houseLevel),
    streakDays: Math.max(local.streakDays, remote.streakDays),
    totalPlaySec: Math.max(local.totalPlaySec, remote.totalPlaySec),
    totalRounds: Math.max(local.totalRounds, remote.totalRounds),
    weightKg: newer.weightKg, poopCount: newer.poopCount, magicTreats: newer.magicTreats,
    pendingDrops: newer.pendingDrops,
    dropPityCount: newer.dropPityCount,
    dropLegendPity: newer.dropLegendPity,
    totalDropsOpened: Math.max(local.totalDropsOpened, remote.totalDropsOpened),
    unlockedTricks: [...new Set([...local.unlockedTricks, ...remote.unlockedTricks])],
    gardenPlant: newer.gardenPlant,
    roomDecors: { unlocked: [...new Set([...local.roomDecors.unlocked, ...remote.roomDecors.unlocked])], placed: newer.roomDecors.placed },
    puzzlePostcard: {
      index: Math.max(local.puzzlePostcard.index, remote.puzzlePostcard.index),
      tiles: newer.puzzlePostcard.tiles,
      completed: [...new Set([...local.puzzlePostcard.completed, ...remote.puzzlePostcard.completed])]
    },
    weeklyCalendar, familyCup, stickerAlbum, daily, stars: mergedStars, bestScores: mergedBest,
    plBestThresholds: mergePl(local.plBestThresholds, remote.plBestThresholds),
    plBestByDevice: { PC: mergePl(local.plBestByDevice?.PC, remote.plBestByDevice?.PC), Dotyk: mergePl(local.plBestByDevice?.Dotyk, remote.plBestByDevice?.Dotyk) },
    clinicalEvents: sanitizeClinicalEvents([...local.clinicalEvents, ...remote.clinicalEvents]),
    islandChestsClaimed: [...new Set([...local.islandChestsClaimed, ...remote.islandChestsClaimed])],
    claimedLevelRewards: [...new Set([...local.claimedLevelRewards, ...remote.claimedLevelRewards])],
    ownedItems: [...new Set([...local.ownedItems, ...remote.ownedItems])],
    badges: [...new Set([...local.badges, ...remote.badges])],
    weeklyEyeTests: mergeTests(local.weeklyEyeTests, remote.weeklyEyeTests),
    weeklyPatchEyeTests: mergeTests(local.weeklyPatchEyeTests, remote.weeklyPatchEyeTests)
  });
}

// --- Pomocniki gwiazdek, Dropów, Ogródka, Puzzli, Pucharu i Gimnastyki ---

export function getGameStars(petState, gameId) {
  const map = (petState?.stars && petState.stars[gameId]) || {};
  let total = 0;
  for (let l = 1; l <= 10; l += 1) total += Math.round(clamp(map[String(l)], 0, 3, 0));
  return { total, max: 30, levels: map };
}

export function getTotalStars(petState) {
  if (!petState?.stars) return 0;
  let sum = 0;
  for (const lvlMap of Object.values(petState.stars)) {
    if (!lvlMap || typeof lvlMap !== 'object') continue;
    for (let l = 1; l <= 10; l += 1) sum += Math.round(clamp(lvlMap[String(l)], 0, 3, 0));
  }
  return sum;
}

export function getMaxUnlockedLevel(petState, gameId, unlockAll = false) {
  if (unlockAll) return 10;
  const map = (petState?.stars && petState.stars[gameId]) || {};
  let unlocked = 3;
  for (let lvl = 3; lvl < 10; lvl += 1) if ((map[String(lvl)] || 0) >= 1) unlocked = Math.max(unlocked, lvl + 1);
  return Math.round(clamp(unlocked, 3, 10, 3));
}

export function getPlBestThreshold(petState, key, deviceType = null) {
  if (!PL_KEYS.includes(key)) return null;
  if (deviceType === 'PC' || deviceType === 'Dotyk') return petState?.plBestByDevice?.[deviceType]?.[key] ?? null;
  return petState?.plBestThresholds?.[key] ?? null;
}

export function addClinicalEvent({ date = getTodayKey(), label, kind = 'other' } = {}) {
  const cleanLabel = String(label || '').trim().slice(0, 80);
  if (!cleanLabel) return loadPetState();
  const state = loadPetState();
  state.clinicalEvents.push({ id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: String(date).slice(0, 10), label: cleanLabel, kind: EVENT_KINDS.includes(evKind(kind)) ? kind : 'other' });
  return savePetState(state, true);
}
function evKind(k) { return k; }

export function deleteClinicalEvent(id) {
  const state = loadPetState();
  state.clinicalEvents = state.clinicalEvents.filter((e) => e.id !== id);
  return savePetState(state, true);
}

export function recordAdventureStepDone(therapyMode, gameId) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const state = loadPetState();
  if (!state.daily.adventures) state.daily.adventures = createEmptyAdventures();
  if (!state.daily.adventures[mode].completed.includes(gameId)) {
    state.daily.adventures[mode].completed.push(gameId);
    return savePetState(state, true);
  }
  return state;
}

export function claimAdventureBonus(therapyMode) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const state = loadPetState();
  const adv = state.daily.adventures?.[mode];
  if (!adv || adv.bonusClaimed) return null;
  adv.bonusClaimed = true;
  state.xp += 40; state.level = calcLevelFromXp(state.xp); state.emeralds += 25;
  return savePetState(state, true);
}

export function grantSurpriseBonus() {
  const state = loadPetState();
  state.emeralds += 5;
  state.daily.surpriseDoneToday = (state.daily.surpriseDoneToday || 0) + 1;
  return savePetState(state, true);
}

export function applyGymWeightLoss(kg = 1) {
  const state = loadPetState();
  const drop = Math.max(1, Math.round(Number(kg) || 1));
  const beforeKg = state.weightKg || 4;
  state.weightKg = Math.max(3, beforeKg - drop);
  state.chubbiness = Math.round(clamp((state.chubbiness ?? 28) - 18 * drop, 10, 100, 18));
  state.mood = Math.min(100, state.mood + 6);
  const saved = savePetState(state, true);
  return { pet: saved, beforeKg, afterKg: saved.weightKg, lostKg: Math.max(0, beforeKg - saved.weightKg) };
}

export function recordFamilyCupResult(winner = 'lena') {
  const state = loadPetState();
  if (winner === 'lena') {
    state.familyCup.lenaWins += 1;
    const today = getTodayKey();
    const stk = state.stickerAlbum.find((s) => s.date === today);
    if (stk) stk.holo = true;
  } else if (winner === 'parent') {
    state.familyCup.parentWins += 1;
  }
  return savePetState(state, true);
}

export function waterGardenPlant() {
  const state = loadPetState();
  if ((state.gardenPlant?.waterDrops || 0) <= 0) return null;
  state.gardenPlant.waterDrops -= 1;
  let bloomedSpecies = null;
  if (state.gardenPlant.stage >= 3) {
    bloomedSpecies = state.gardenPlant.species;
    state.gardenPlant.blooms.push(bloomedSpecies);
    const nextIdx = (PLANT_SPECIES.indexOf(bloomedSpecies) + 1) % PLANT_SPECIES.length;
    state.gardenPlant.species = PLANT_SPECIES[nextIdx];
    state.gardenPlant.stage = 0;
    state.emeralds += 25;
    state.xp += 20;
    state.level = calcLevelFromXp(state.xp);
  } else {
    state.gardenPlant.stage += 1;
    state.xp += 5;
    state.level = calcLevelFromXp(state.xp);
  }
  return { pet: savePetState(state, true), bloomedSpecies };
}

export function claimPuzzlePostcard() {
  const state = loadPetState();
  if ((state.puzzlePostcard?.tiles || 0) < 9) return null;
  const finishedId = POSTCARD_IDS[state.puzzlePostcard.index % POSTCARD_IDS.length];
  if (!state.puzzlePostcard.completed.includes(finishedId)) state.puzzlePostcard.completed.push(finishedId);
  state.puzzlePostcard.tiles = 0;
  state.puzzlePostcard.index = (state.puzzlePostcard.index + 1) % POSTCARD_IDS.length;
  state.emeralds += 35;
  state.xp += 25;
  state.level = calcLevelFromXp(state.xp);
  return { pet: savePetState(state, true), finishedId };
}

export function saveRoomDecorPos(decorId, room, xPct, yPct) {
  const state = loadPetState();
  if (!state.roomDecors.unlocked.includes(decorId)) return state;
  const list = state.roomDecors.placed.filter((p) => !(p.id === decorId && p.room === room));
  list.push({ id: decorId, room, xPct: Math.round(clamp(xPct, 10, 90, 50)), yPct: Math.round(clamp(yPct, 24, 78, 66)) });
  state.roomDecors.placed = list;
  return savePetState(state, true);
}

export function consumePendingDrop(dropId = null) {
  const state = loadPetState();
  if (!state.pendingDrops.length) return null;
  const idx = dropId ? state.pendingDrops.findIndex((d) => d.id === dropId) : 0;
  const targetIdx = idx >= 0 ? idx : 0;
  const [drop] = state.pendingDrops.splice(targetIdx, 1);
  savePetState(state, true);
  return drop || null;
}

export function openDailyMysteryBox() {
  const state = loadPetState();
  if (!state.daily.mysteryBoxReady || state.daily.mysteryBoxOpened) return null;
  const pickId = MAGIC_TREAT_IDS[Math.floor(Math.random() * MAGIC_TREAT_IDS.length)];
  const emeraldsGain = 18 + Math.floor(Math.random() * 13);
  const xpGain = 20;
  state.daily.mysteryBoxOpened = true;
  state.magicTreats[pickId] = (state.magicTreats[pickId] || 0) + 1;
  state.emeralds += emeraldsGain;
  state.xp += xpGain;
  state.level = calcLevelFromXp(state.xp);
  const saved = savePetState(state, true);
  return { pet: saved, treatId: pickId, emeraldsGain, xpGain };
}

export function claimWeeklyStickerChest() {
  const state = loadPetState();
  const cal = state.weeklyCalendar;
  if (!cal || cal.chestClaimed || cal.days.length < 5) return null;
  cal.chestClaimed = true;
  state.emeralds += 80;
  state.xp += 60;
  state.level = calcLevelFromXp(state.xp);
  state.magicTreats.rainbow_cupcake = (state.magicTreats.rainbow_cupcake || 0) + 1;
  state.magicTreats.star_cocktail = (state.magicTreats.star_cocktail || 0) + 1;
  return savePetState(state, true);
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
    therapyMode: isPatch ? 'patch' : 'dichoptic',
    playedSec: activePlayed, limitSec: activeLimitSec, totalLimitMin: activeLimitMin,
    remainingSec: Math.max(0, activeLimitSec - activePlayed),
    pct: activeLimitSec > 0 ? Math.min(100, Math.round((activePlayed / activeLimitSec) * 100)) : 100,
    reached: activePlayed >= activeLimitSec,
    dichopticPlayedSec, dichopticLimitMin: dichLimitMin, dichopticLimitSec: dichLimitSec,
    dichopticPct: dichLimitSec > 0 ? Math.min(100, Math.round((dichopticPlayedSec / dichLimitSec) * 100)) : 100,
    dichopticReached: dichopticPlayedSec >= dichLimitSec,
    patchPlayedSec, patchLimitMin, patchLimitSec,
    patchPct: patchLimitSec > 0 ? Math.min(100, Math.round((patchPlayedSec / patchLimitSec) * 100)) : 100,
    patchReached: patchPlayedSec >= patchLimitSec,
    totalPlayedSec, totalScreenWarnReached: totalPlayedSec >= (parentConfig.totalScreenWarnMin || 45) * 60,
    sinceBreakSec, breakIntervalSec, needsBreak202020: sinceBreakSec >= breakIntervalSec
  };
}

export function recordCompletedRoundProgress(summary) {
  const state = loadPetState();
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const gameId = String(summary.gameId || 'unknown');
  const therapyMode = summary.therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const isPl = Boolean(summary.isPlGame);
  const level = Math.round(clamp(summary.level, 1, 10, 1));
  const durationSec = Math.max(1, Math.round(Number(summary.durationSec) || 45));
  const hits = Math.max(0, Math.floor(Number(summary.hits) || 0));
  const fusionHits = Math.max(0, Math.floor(Number(summary.fusionHits) || 0));
  const accuracyPct = Math.round(clamp(summary.accuracyPct, 0, 100, 0));
  const starsEarned = Math.round(clamp(summary.starsEarned, 0, 3, 0));
  const lowAttention = summary.dataQuality === 'low_attention';
  const plLocks = Math.round(clamp(summary.plLocks, 0, 5, 0));

  const xpGain = lowAttention ? 15 : (30 + Math.min(40, Math.floor(hits * 0.8)) + fusionHits * 5 + starsEarned * 5);
  const emeraldGain = lowAttention ? 5 : (10 + starsEarned * 6 + fusionHits * 2);

  const levelBefore = state.level;
  state.xp += xpGain; state.level = calcLevelFromXp(state.xp);
  state.emeralds += emeraldGain;
  state.mood = Math.min(100, state.mood + 6);
  state.chubbiness = Math.round(clamp(state.chubbiness - 8, 0, 100, 28));
  state.energy = Math.round(clamp(state.energy - 6, 25, 100, 90));
  state.isSleeping = false;
  state.totalPlaySec += durationSec;
  state.totalRounds += 1;
  if (state.totalRounds % 2 === 0) {
    if (state.dirtSpots < 4) state.dirtSpots += 1;
    state.hygiene = Math.round(clamp(state.hygiene - 12, 25, 100, 80));
    if (state.dirtSpots >= 3 || state.hygiene < 52) {
      state.poopCount = Math.min(2, (state.poopCount || 0) + 1);
    }
  }
  state.lastNeedsTickAt = Date.now();

  if (state.lastPlayedDate !== today) {
    state.streakDays = state.lastPlayedDate === yesterday ? state.streakDays + 1 : 1;
    state.lastPlayedDate = today;
  }

  const dayIdx = getWeekdayIndexMon0();
  if (!state.weeklyCalendar.days.includes(dayIdx)) {
    state.weeklyCalendar.days.push(dayIdx);
    state.weeklyCalendar.days.sort((a, b) => a - b);
  }
  const existingStk = state.stickerAlbum.find((st) => st.date === today);
  const makeHolo = starsEarned >= 3 || state.weeklyCalendar.days.length >= 5;
  if (!existingStk) {
    state.stickerAlbum.push({ date: today, ico: WEEK_STICKERS[dayIdx] || '⭐', mode: therapyMode, holo: makeHolo });
    state.stickerAlbum = state.stickerAlbum.slice(-120);
  } else if (makeHolo) {
    existingStk.holo = true;
  }

  const boxJustUnlocked = !state.daily.mysteryBoxReady;
  state.daily.mysteryBoxReady = true;

  // Dodaj Kropelkę Światła do Ogródka oraz odkryj 1 kafelek Pocztówki (jeśli runda miała uwagę)
  if (!lowAttention) {
    state.gardenPlant.waterDrops = Math.min(30, (state.gardenPlant.waterDrops || 0) + 1);
    if ((state.puzzlePostcard.tiles || 0) < 9) state.puzzlePostcard.tiles += 1;
  }

  // Dodaj Gwiezdny Drop (max 8 w kolejce i max 8 dziennie)
  let queuedDrop = null;
  if (!lowAttention && (state.daily.dropsEarnedToday || 0) < 8 && state.pendingDrops.length < 8) {
    queuedDrop = {
      id: `drp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      level,
      stars: starsEarned,
      isPlGame: isPl,
      plLocks,
      therapyMode,
      createdAt: Date.now()
    };
    state.pendingDrops.push(queuedDrop);
    state.daily.dropsEarnedToday = (state.daily.dropsEarnedToday || 0) + 1;
  }

  state.daily.playSec += durationSec;
  state.daily.sinceBreakSec += durationSec;
  state.daily.roundsToday += 1;
  if (therapyMode === 'patch') {
    state.daily.patchPlaySec += durationSec; state.daily.patchRoundsToday += 1;
    if (isPl) state.daily.plRoundsToday += 1; else state.daily.patchActionRoundsToday += 1;
  } else { state.daily.dichopticRoundsToday += 1; }
  if (lowAttention) state.daily.lowAttentionCountToday = (state.daily.lowAttentionCountToday || 0) + 1;
  if (!state.daily.gamesPlayedToday.includes(gameId)) state.daily.gamesPlayedToday.push(gameId);
  state.daily.fusionCaughtToday += fusionHits;
  if (accuracyPct >= 80 && !lowAttention) state.daily.highAccRoundsToday += 1;

  if (!state.daily.adventures) state.daily.adventures = createEmptyAdventures();
  if (!state.daily.adventures[therapyMode].completed.includes(gameId)) {
    state.daily.adventures[therapyMode].completed.push(gameId);
  }

  let improvedPlThreshold = false;
  const plKey = summary.plKey || null;
  const plVal = Number(summary.plThresholdValue);
  const dev = summary.deviceType === 'Dotyk' ? 'Dotyk' : 'PC';
  if (isPl && plKey && PL_KEYS.includes(plKey) && Number.isFinite(plVal) && plVal > 0 && !lowAttention) {
    const cleanVal = Number(plVal.toFixed(2));
    if (state.plBestThresholds[plKey] === null || cleanVal < state.plBestThresholds[plKey]) { state.plBestThresholds[plKey] = cleanVal; improvedPlThreshold = true; }
    if (state.plBestByDevice[dev][plKey] === null || cleanVal < state.plBestByDevice[dev][plKey]) state.plBestByDevice[dev][plKey] = cleanVal;
  }

  const starKey = (therapyMode === 'patch' && !isPl) ? `${gameId}__patch` : gameId;
  if (!state.stars[starKey]) state.stars[starKey] = {};
  const prevStars = state.stars[starKey][String(level)] || 0;
  const bestStars = Math.max(prevStars, starsEarned);
  const newStarsDelta = Math.max(0, bestStars - prevStars);
  state.stars[starKey][String(level)] = bestStars;
  state.daily.starsEarnedToday += starsEarned;

  if (!lowAttention) {
    const prevBest = state.bestScores[starKey] || { score: 0, accuracyPct: 0, maxCombo: 0, bestRtMs: null };
    const rtMs = Number(summary.medianReactionMs || summary.avgReactionMs) || null;
    state.bestScores[starKey] = { score: Math.max(prevBest.score || 0, Number(summary.score) || 0), accuracyPct: Math.max(prevBest.accuracyPct || 0, accuracyPct), maxCombo: Math.max(prevBest.maxCombo || 0, Number(summary.maxCombo) || 0), bestRtMs: prevBest.bestRtMs && rtMs ? Math.min(prevBest.bestRtMs, rtMs) : (prevBest.bestRtMs || rtMs) };
  }

  const saved = savePetState(state, true);
  return {
    petState: saved, xpGain, emeraldGain, levelBefore, levelAfter: saved.level,
    leveledUp: saved.level > levelBefore, starsEarned, newStarsDelta,
    improvedPlThreshold, lowAttention, boxJustUnlocked, queuedDrop
  };
}

export function recordBreak202020() {
  const state = loadPetState();
  state.daily.sinceBreakSec = 0; state.daily.breaksCompleted += 1;
  state.xp += 10; state.level = calcLevelFromXp(state.xp); state.emeralds += 5;
  state.energy = Math.round(clamp(state.energy + 25, 25, 100, 100));
  state.mood = Math.round(clamp(state.mood + 5, 40, 100, 100));
  state.lastNeedsTickAt = Date.now();
  return savePetState(state, true);
}

export function recordPatchSelfCheck() { const s = loadPetState(); s.daily.patchCheckPassedAt = Date.now(); return savePetState(s, false); }

export function addBonusDailyMinutes(minutes = 10, therapyMode = 'dichoptic') {
  const state = loadPetState();
  if (therapyMode === 'patch') state.daily.patchBonusLimitMin = Math.round(clamp((state.daily.patchBonusLimitMin || 0) + minutes, 0, 45, 0));
  else state.daily.bonusLimitMin = Math.round(clamp((state.daily.bonusLimitMin || 0) + minutes, 0, 60, 0));
  return savePetState(state, true);
}

export function loadUiState() {
  const saved = safeGet(KEYS.UI_STATE, null); const src = saved && typeof saved === 'object' ? saved : {};
  const lastTherapyMode = src.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  const glassesMode = ['dichoptic', 'patch', 'normal'].includes(src.glassesMode) ? src.glassesMode : lastTherapyMode;
  return {
    lastGameId: typeof src.lastGameId === 'string' ? src.lastGameId : 'catcher',
    lastIsland: Math.round(clamp(src.lastIsland, 1, 5, 1)),
    lastTherapyMode,
    glassesMode,
    lastModeSelectedAt: Math.max(0, Number(src.lastModeSelectedAt) || 0),
    lastModeSelectedDate: typeof src.lastModeSelectedDate === 'string' ? src.lastModeSelectedDate : '',
    lastLevelByGame: src.lastLevelByGame && typeof src.lastLevelByGame === 'object' ? src.lastLevelByGame : {},
    analyticsNoPin: Boolean(src.analyticsNoPin),
    hapticsEnabled: src.hapticsEnabled !== undefined ? Boolean(src.hapticsEnabled) : true
  };
}

export function saveUiState(patch) {
  const next = { ...loadUiState(), ...(patch && typeof patch === 'object' ? patch : {}) };
  next.lastIsland = Math.round(clamp(next.lastIsland, 1, 5, 1));
  next.lastTherapyMode = next.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  next.glassesMode = ['dichoptic', 'patch', 'normal'].includes(next.glassesMode) ? next.glassesMode : next.lastTherapyMode;
  next.analyticsNoPin = Boolean(next.analyticsNoPin);
  next.hapticsEnabled = next.hapticsEnabled !== undefined ? Boolean(next.hapticsEnabled) : true;
  safeSet(KEYS.UI_STATE, next); return next;
}

export function setSelectedTherapyMode(mode) {
  const clean = mode === 'patch' ? 'patch' : 'dichoptic';
  return saveUiState({
    lastTherapyMode: clean,
    glassesMode: clean,
    lastModeSelectedAt: Date.now(),
    lastModeSelectedDate: getTodayKey(),
    lastIsland: clean === 'patch' ? 5 : 1
  });
}

export function setSelectedGlassesMode(mode) {
  if (mode === 'normal') {
    return saveUiState({
      glassesMode: 'normal',
      lastModeSelectedAt: Date.now(),
      lastModeSelectedDate: getTodayKey()
    });
  }
  return setSelectedTherapyMode(mode);
}

export function isModePromptNeeded(maxAgeMs = 2 * 60 * 60 * 1000) {
  const ui = loadUiState();
  if (!ui.lastModeSelectedAt || ui.lastModeSelectedDate !== getTodayKey()) return true;
  return (Date.now() - ui.lastModeSelectedAt) > maxAgeMs;
}

export function isGlassesPromptNeeded(maxAgeMs = 2 * 60 * 60 * 1000) {
  return isModePromptNeeded(maxAgeMs);
}

export function loadCloudConfig() {
  const saved = safeGet(KEYS.CLOUD_CFG, null); const src = saved && typeof saved === 'object' ? saved : {};
  return { url: typeof src.url === 'string' ? src.url.trim() : '', anonKey: typeof src.anonKey === 'string' ? src.anonKey.trim() : '', email: typeof src.email === 'string' ? src.email.trim() : '', accessToken: typeof src.accessToken === 'string' ? src.accessToken : '', refreshToken: typeof src.refreshToken === 'string' ? src.refreshToken : '', tokenExpiresAt: Number(src.tokenExpiresAt) || 0, lastSyncAt: typeof src.lastSyncAt === 'string' ? src.lastSyncAt : null };
}

export function saveCloudConfig(patch) { safeSet(KEYS.CLOUD_CFG, { ...loadCloudConfig(), ...(patch && typeof patch === 'object' ? patch : {}) }); return loadCloudConfig(); }

export function exportFullBackup() {
  const { parentPin: _omitPin, ...safeParent } = loadParentConfig();
  return { schemaVersion: '7.2', exportedAt: new Date().toISOString(), deviceCalibration: loadDeviceCalibration(), parentConfig: safeParent, petState: loadPetState(), sessions: loadSessions() };
}
