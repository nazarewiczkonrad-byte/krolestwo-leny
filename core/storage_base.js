/**
 * Królestwo Leny v19.2 — Rdzeń pamięci lokalnej, kalibracji, ustawień i sesji
 * 100% wsteczna kompatybilność kluczy localStorage i schematu Supabase + progi stereo_rds & vergence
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

export const STORAGE_KEYS = Object.freeze({
  DEVICE_CAL: 'kl_device_cal_v1',
  PARENT_CFG: 'kl_parent_cfg_v1',
  SESSIONS: 'kl_sessions_v1',
  PET_STATE: 'kl_pet_state_v1',
  UI_STATE: 'kl_ui_state_v1',
  CLOUD_CFG: 'kl_cloud_cfg_v1'
});

export const PL_KEYS = Object.freeze([
  'gabor', 'flankers', 'crowding', 'vernier', 'hunt', 'mot', 'contour', 'motion', 'reading',
  'stereo_rds', 'vergence'
]);

export const HIGHER_BETTER_PL_KEYS = new Set(['vergence']);

export const WEEK_STICKERS = Object.freeze(['⭐', '💎', '🦋', '🌈', '🌸', '🦄', '👑']);
export const TRICK_IDS = Object.freeze(['spin', 'flip', 'dance', 'wink_heart', 'juggle']);
export const PLANT_SPECIES = Object.freeze(['star_rose', 'crystal_lotus', 'rainbow_sunflower', 'space_cactus']);
export const ROOM_DECOR_IDS = Object.freeze(['decor_pillow', 'decor_bear', 'decor_lamp', 'decor_shelf', 'decor_poster', 'decor_plant']);
export const POSTCARD_IDS = Object.freeze(['space_rocket', 'coral_reef', 'royal_ball', 'star_meadow']);

const QUALITY_3D_MODES = Object.freeze(['auto', 'high', '2d']);
const memStore = new Map();

export function clamp(val, min, max, fallback = min) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return n < min ? min : (n > max ? max : n);
}

export function getTodayKey(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}

export function getCurrentSeasonKey(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
}

export function getYesterdayKey(dateObj = new Date()) {
  return getTodayKey(new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() - 1, 12, 0, 0));
}

export function shiftDateKey(baseDateKey, addDays) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(baseDateKey || ''));
  if (!m) return '';
  return getTodayKey(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(addDays || 0), 12, 0, 0));
}

export function daysBetweenKeys(fromKey, toKey) {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fromKey || ''));
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(toKey || ''));
  if (!m1 || !m2) return 999;
  const t1 = new Date(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]), 12, 0, 0).getTime();
  const t2 = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]), 12, 0, 0).getTime();
  return Math.round((t2 - t1) / 86400000);
}

export function getMondayWeekKey(dateObj = new Date()) {
  const d = dateObj.getDay();
  return getTodayKey(new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() + (d === 0 ? -6 : 1 - d), 12, 0, 0));
}

export function getWeekdayIndexMon0(dateObj = new Date()) { const d = dateObj.getDay(); return d === 0 ? 6 : d - 1; }

export function safeGet(key, fallback = null) {
  try { const raw = window.localStorage.getItem(key); if (raw !== null) return JSON.parse(raw); } catch { /* RAM */ }
  if (memStore.has(key)) { try { return JSON.parse(memStore.get(key)); } catch { return fallback; } }
  return fallback;
}

export function safeSet(key, value) {
  let serialized = '';
  try { serialized = JSON.stringify(value); } catch { return false; }
  memStore.set(key, serialized);
  try { window.localStorage.setItem(key, serialized); return true; } catch { return false; }
}

export function cloneDeep(obj) { return JSON.parse(JSON.stringify(obj)); }

export const DEFAULT_PROFILES = Object.freeze([
  { id: 'main-calibrated', name: 'Mój główny profil (Skalibrowany)', bgMode: 'dark', bgAntiCrosstalk: 6, leftGreen: { r: 0, g: 28, b: 10, luminance: 100 }, rightRed: { r: 89, g: 0, b: 0, luminance: 95 }, builtin: true },
  { id: 'home-light', name: 'Okulary domowe (Jasne)', bgMode: 'light', bgAntiCrosstalk: 8, leftGreen: { r: 248, g: 35, b: 35, luminance: 100 }, rightRed: { r: 25, g: 242, b: 210, luminance: 95 }, builtin: true },
  { id: 'desk-monitor', name: 'Monitor biurko', bgMode: 'dark', bgAntiCrosstalk: 8, leftGreen: { r: 0, g: 42, b: 12, luminance: 100 }, rightRed: { r: 105, g: 0, b: 0, luminance: 95 }, builtin: true },
  { id: 'tablet-lcd', name: 'Tablet', bgMode: 'dark', bgAntiCrosstalk: 10, leftGreen: { r: 0, g: 48, b: 14, luminance: 100 }, rightRed: { r: 115, g: 0, b: 0, luminance: 95 }, builtin: true },
  { id: 'phone-oled', name: 'Telefon OLED', bgMode: 'dark', bgAntiCrosstalk: 4, leftGreen: { r: 0, g: 32, b: 10, luminance: 100 }, rightRed: { r: 92, g: 0, b: 0, luminance: 95 }, builtin: true }
]);

function sanitizeChannel(ch, def) {
  const src = ch && typeof ch === 'object' ? ch : def;
  return {
    r: Math.round(clamp(src.r, 0, 255, def.r)), g: Math.round(clamp(src.g, 0, 255, def.g)),
    b: Math.round(clamp(src.b, 0, 255, def.b)), luminance: Math.round(clamp(src.luminance, 10, 100, def.luminance))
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
  return { activeProfileId: 'main-calibrated', profiles: cloneDeep(DEFAULT_PROFILES), pxPerMm: 3.78, cardCalibrated: false, gamma: 2.2, gammaCalibrated: false, previewMode: 'anaglyph' };
}

export function loadDeviceCalibration() {
  const def = createDefaultDeviceCalibration();
  const saved = safeGet(STORAGE_KEYS.DEVICE_CAL, null);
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

export function saveDeviceCalibration(patch) { safeSet(STORAGE_KEYS.DEVICE_CAL, { ...loadDeviceCalibration(), ...(patch && typeof patch === 'object' ? patch : {}) }); return loadDeviceCalibration(); }
export function getActiveProfile() { const cal = loadDeviceCalibration(); return cal.profiles.find((p) => p.id === cal.activeProfileId) || cal.profiles[0]; }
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
export function resetDeviceCalibration() { const def = createDefaultDeviceCalibration(); safeSet(STORAGE_KEYS.DEVICE_CAL, def); return def; }

export const DEFAULT_PARENT_CONFIG = Object.freeze({
  rightEyeContrast: 60, dailyLimitMin: 30, patchDailyLimitMin: 20, totalScreenWarnMin: 45,
  allowSelfModeSwitch: true, adaptivePouOptics: false, quality3d: 'auto',
  joystickEnabled: true, reminderEnabled: false, reminderTime: '17:30',
  breakIntervalSec: 300, roundDurationSec: 45, autoBalance: false, scaleTargetContrast: true,
  allowRoleRotation: false, rolesSwapped: false, requireFourShapeTest: true,
  testMode: false, unlockAllLevels: false, parentPin: '1234', updatedAt: null
});

function sanitizeParentConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowRot = Boolean(src.allowRoleRotation);
  const pinStr = String(src.parentPin ?? DEFAULT_PARENT_CONFIG.parentPin).replace(/\D/g, '').slice(0, 4);
  const remTime = /^\d{2}:\d{2}$/.test(String(src.reminderTime || '')) ? String(src.reminderTime) : '17:30';
  return {
    rightEyeContrast: Math.round(clamp(src.rightEyeContrast, STORAGE_LIMITS.MIN_CONTRAST, STORAGE_LIMITS.MAX_CONTRAST, 60)),
    dailyLimitMin: Math.round(clamp(src.dailyLimitMin, STORAGE_LIMITS.MIN_DAILY_MIN, STORAGE_LIMITS.MAX_DAILY_MIN, 30)),
    patchDailyLimitMin: Math.round(clamp(src.patchDailyLimitMin, STORAGE_LIMITS.MIN_PATCH_DAILY_MIN, STORAGE_LIMITS.MAX_PATCH_DAILY_MIN, 20)),
    totalScreenWarnMin: Math.round(clamp(src.totalScreenWarnMin, 20, 90, 45)),
    allowSelfModeSwitch: src.allowSelfModeSwitch !== undefined ? Boolean(src.allowSelfModeSwitch) : true,
    adaptivePouOptics: Boolean(src.adaptivePouOptics),
    quality3d: QUALITY_3D_MODES.includes(src.quality3d) ? src.quality3d : 'auto',
    joystickEnabled: src.joystickEnabled !== undefined ? Boolean(src.joystickEnabled) : true,
    reminderEnabled: Boolean(src.reminderEnabled), reminderTime: remTime,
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

export function loadParentConfig() { return sanitizeParentConfig(safeGet(STORAGE_KEYS.PARENT_CFG, null)); }
export function saveParentConfig(patch) {
  const next = sanitizeParentConfig({ ...loadParentConfig(), ...(patch && typeof patch === 'object' ? patch : {}), updatedAt: new Date().toISOString() });
  safeSet(STORAGE_KEYS.PARENT_CFG, next); return next;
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

function trimSessionsWindow(sessions) {
  if (!Array.isArray(sessions)) return [];
  const unsynced = []; const synced = [];
  for (const s of sessions) { if (!s || !s.id) continue; if (s.synced === true) synced.push(s); else unsynced.push(s); }
  synced.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  const combined = [...unsynced, ...synced.slice(0, STORAGE_LIMITS.MAX_SYNCED_SESSIONS)];
  combined.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  return combined;
}
export function loadSessions() { const r = safeGet(STORAGE_KEYS.SESSIONS, []); return Array.isArray(r) ? r : []; }
export function saveSession(session) {
  if (!session || !session.id) return false;
  const list = loadSessions(); const idx = list.findIndex((it) => it.id === session.id);
  const record = { ...session, patientTag: 'corka_8', therapyMode: session.therapyMode === 'patch' ? 'patch' : 'dichoptic', level: Math.round(clamp(session.level, STORAGE_LIMITS.MIN_LEVEL, STORAGE_LIMITS.MAX_LEVEL, 1)), starsEarned: Math.round(clamp(session.starsEarned, 0, 3, 0)), fatigue: Math.round(clamp(session.fatigue, 1, 5, 1)), synced: Boolean(session.synced) };
  if (idx >= 0) list[idx] = record; else list.unshift(record);
  return safeSet(STORAGE_KEYS.SESSIONS, trimSessionsWindow(list));
}
export function updateSession(id, patch) {
  if (!id || !patch || typeof patch !== 'object') return null;
  const list = loadSessions(); const idx = list.findIndex((s) => s.id === id); if (idx < 0) return null;
  const updated = { ...list[idx], ...patch };
  if (patch.fatigue !== undefined) updated.fatigue = Math.round(clamp(patch.fatigue, 1, 5, 1));
  list[idx] = updated; safeSet(STORAGE_KEYS.SESSIONS, trimSessionsWindow(list)); return updated;
}
export function getUnsyncedSessions() { return loadSessions().filter((s) => s && s.synced !== true); }
export function markSessionsSynced(ids) {
  if (!Array.isArray(ids) || !ids.length) return;
  const set = new Set(ids);
  safeSet(STORAGE_KEYS.SESSIONS, trimSessionsWindow(loadSessions().map((s) => (set.has(s.id) ? { ...s, synced: true } : s))));
}

export function loadUiState() {
  const saved = safeGet(STORAGE_KEYS.UI_STATE, null); const src = saved && typeof saved === 'object' ? saved : {};
  const lastTherapyMode = src.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  const glassesMode = ['dichoptic', 'patch', 'normal'].includes(src.glassesMode) ? src.glassesMode : lastTherapyMode;
  const lastIsland = src.lastIsland === 'all_rg' ? 'all_rg' : Math.round(clamp(src.lastIsland, 1, 5, 'all_rg'));
  const lastPatchTab = ['all_p', 'pl', 'act'].includes(src.lastPatchTab) ? src.lastPatchTab : 'pl';
  return {
    lastGameId: typeof src.lastGameId === 'string' ? src.lastGameId : 'catcher',
    lastIsland, lastPatchTab, lastTherapyMode, glassesMode,
    lastModeSelectedAt: Math.max(0, Number(src.lastModeSelectedAt) || 0),
    lastModeSelectedDate: typeof src.lastModeSelectedDate === 'string' ? src.lastModeSelectedDate : '',
    lastWelcomeDate: typeof src.lastWelcomeDate === 'string' ? src.lastWelcomeDate : '',
    seenTutorials: Array.isArray(src.seenTutorials) ? [...new Set(src.seenTutorials.map(String))].slice(0, 40) : [],
    lastLevelByGame: src.lastLevelByGame && typeof src.lastLevelByGame === 'object' ? src.lastLevelByGame : {},
    analyticsNoPin: Boolean(src.analyticsNoPin),
    hapticsEnabled: src.hapticsEnabled !== undefined ? Boolean(src.hapticsEnabled) : true
  };
}

export function saveUiState(patch) {
  const next = { ...loadUiState(), ...(patch && typeof patch === 'object' ? patch : {}) };
  next.lastIsland = next.lastIsland === 'all_rg' ? 'all_rg' : Math.round(clamp(next.lastIsland, 1, 5, 'all_rg'));
  next.lastPatchTab = ['all_p', 'pl', 'act'].includes(next.lastPatchTab) ? next.lastPatchTab : 'pl';
  next.lastTherapyMode = next.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  next.glassesMode = ['dichoptic', 'patch', 'normal'].includes(next.glassesMode) ? next.glassesMode : next.lastTherapyMode;
  next.analyticsNoPin = Boolean(next.analyticsNoPin);
  next.hapticsEnabled = next.hapticsEnabled !== undefined ? Boolean(next.hapticsEnabled) : true;
  next.seenTutorials = Array.isArray(next.seenTutorials) ? [...new Set(next.seenTutorials.map(String))].slice(0, 40) : [];
  safeSet(STORAGE_KEYS.UI_STATE, next); return next;
}

export function setSelectedTherapyMode(mode) {
  const clean = mode === 'patch' ? 'patch' : 'dichoptic';
  return saveUiState({ lastTherapyMode: clean, glassesMode: clean, lastModeSelectedAt: Date.now(), lastModeSelectedDate: getTodayKey(), lastIsland: clean === 'patch' ? 5 : 'all_rg' });
}
export function setSelectedGlassesMode(mode) {
  if (mode === 'normal') return saveUiState({ glassesMode: 'normal', lastModeSelectedAt: Date.now(), lastModeSelectedDate: getTodayKey() });
  return setSelectedTherapyMode(mode);
}
export function isModePromptNeeded(maxAgeMs = 2 * 60 * 60 * 1000) {
  const ui = loadUiState(); if (!ui.lastModeSelectedAt || ui.lastModeSelectedDate !== getTodayKey()) return true;
  return (Date.now() - ui.lastModeSelectedAt) > maxAgeMs;
}
export function isGlassesPromptNeeded(maxAgeMs = 2 * 60 * 60 * 1000) { return isModePromptNeeded(maxAgeMs); }

export function loadCloudConfig() {
  const saved = safeGet(STORAGE_KEYS.CLOUD_CFG, null); const src = saved && typeof saved === 'object' ? saved : {};
  return { url: typeof src.url === 'string' ? src.url.trim() : '', anonKey: typeof src.anonKey === 'string' ? src.anonKey.trim() : '', email: typeof src.email === 'string' ? src.email.trim() : '', accessToken: typeof src.accessToken === 'string' ? src.accessToken : '', refreshToken: typeof src.refreshToken === 'string' ? src.refreshToken : '', tokenExpiresAt: Number(src.tokenExpiresAt) || 0, lastSyncAt: typeof src.lastSyncAt === 'string' ? src.lastSyncAt : null };
}
export function saveCloudConfig(patch) { safeSet(STORAGE_KEYS.CLOUD_CFG, { ...loadCloudConfig(), ...(patch && typeof patch === 'object' ? patch : {}) }); return loadCloudConfig(); }