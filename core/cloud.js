/**
 * Królestwo Leny v19.1 — Moduł Chmury Supabase (Multi-Device Sync: Xiaomi 17 <-> Motorola Edge 30 Neo)
 * Offline-First + Pełny merge pet_state + RPC + Auth Rodzica + Timeout 6 s
 */

import {
  loadCloudConfig,
  saveCloudConfig,
  loadParentConfig,
  getCloudSyncableParentConfig,
  applyRemoteParentConfig,
  loadSessions,
  saveSession,
  getUnsyncedSessions,
  markSessionsSynced,
  loadPetState,
  savePetState,
  mergePetStates
} from './storage.js';

const REQUEST_TIMEOUT_MS = 6000;
let syncInFlight = null;

function stateFingerprint(st) {
  if (!st || typeof st !== 'object') return '';
  const copy = { ...st };
  delete copy.revision;
  delete copy.updatedAt;
  delete copy.lastNeedsTickAt;
  return JSON.stringify(copy);
}

export function normalizeSupabaseUrl(rawUrl) {
  const s = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function isCloudConfigured() {
  const cfg = loadCloudConfig();
  return Boolean(normalizeSupabaseUrl(cfg.url) && cfg.anonKey);
}

export function isParentCloudSignedIn() {
  const cfg = loadCloudConfig();
  return Boolean(cfg.refreshToken || (cfg.accessToken && Date.now() < (cfg.tokenExpiresAt || 0)));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Przekroczono czas odpowiedzi chmury (6 s) — dane zostały zapisane lokalnie.');
    }
    throw new Error('Brak połączenia z internetem lub serwerem Supabase.');
  } finally {
    window.clearTimeout(timer);
  }
}

function buildHeaders(anonKey, userAccessToken = null, extra = {}) {
  const headers = { apikey: anonKey, 'Content-Type': 'application/json', ...extra };
  if (userAccessToken) {
    headers.Authorization = `Bearer ${userAccessToken}`;
  } else if (String(anonKey).startsWith('eyJ')) {
    headers.Authorization = `Bearer ${anonKey}`;
  }
  return headers;
}

async function parseErrorMessage(res, fallbackMsg) {
  try {
    const data = await res.json();
    const detail = data?.msg || data?.message || data?.error_description || data?.error || data?.hint;
    if (detail) return `${fallbackMsg} (${detail})`;
  } catch {
    // brak treści JSON
  }
  return `${fallbackMsg} (HTTP ${res.status})`;
}

// --- 1. Autoryzacja Rodzica (Supabase Auth + refresh_token) ---

export async function signInParent(email, password) {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) {
    throw new Error('Najpierw wpisz Project URL oraz Publishable key projektu Supabase.');
  }
  const cleanEmail = String(email || '').trim();
  const cleanPass = String(password || '');
  if (!cleanEmail || !cleanPass) throw new Error('Wpisz adres e-mail i hasło Rodzica.');

  const res = await fetchWithTimeout(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: buildHeaders(cfg.anonKey),
    body: JSON.stringify({ email: cleanEmail, password: cleanPass })
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Nie udało się zalogować Rodzica'));

  const data = await res.json();
  const expiresIn = Number(data?.expires_in) || 3600;
  saveCloudConfig({
    url: baseUrl,
    email: data?.user?.email || cleanEmail,
    accessToken: data?.access_token || '',
    refreshToken: data?.refresh_token || '',
    tokenExpiresAt: Date.now() + expiresIn * 1000
  });
  return { email: data?.user?.email || cleanEmail };
}

export async function ensureFreshParentToken() {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) return null;
  if (cfg.accessToken && Date.now() < (cfg.tokenExpiresAt || 0) - 90_000) return cfg.accessToken;
  if (!cfg.refreshToken) return null;

  try {
    const res = await fetchWithTimeout(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: buildHeaders(cfg.anonKey),
      body: JSON.stringify({ refresh_token: cfg.refreshToken })
    });
    if (!res.ok) {
      if (res.status === 400 || res.status === 401) {
        saveCloudConfig({ accessToken: '', refreshToken: '', tokenExpiresAt: 0 });
      }
      return null;
    }
    const data = await res.json();
    const expiresIn = Number(data?.expires_in) || 3600;
    const nextAccess = data?.access_token || '';
    saveCloudConfig({
      accessToken: nextAccess,
      refreshToken: data?.refresh_token || cfg.refreshToken,
      tokenExpiresAt: Date.now() + expiresIn * 1000
    });
    return nextAccess || null;
  } catch {
    return null;
  }
}

export async function signOutParent() {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  const token = cfg.accessToken;
  saveCloudConfig({ accessToken: '', refreshToken: '', tokenExpiresAt: 0 });
  if (baseUrl && cfg.anonKey && token) {
    try {
      await fetchWithTimeout(`${baseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: buildHeaders(cfg.anonKey, token)
      }, 3000);
    } catch {
      // lokalne wylogowanie już gotowe
    }
  }
}

// --- 2. Test połączenia i zdalny parent_config (bez ruszania lokalnego R/G per urządzenie!) ---

export async function testCloudConnection() {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) throw new Error('Wpisz Project URL i Publishable key z Supabase.');

  const res = await fetchWithTimeout(
    `${baseUrl}/rest/v1/parent_config?id=eq.default&select=id,right_eye_contrast,daily_limit_min`,
    { method: 'GET', headers: buildHeaders(cfg.anonKey) }
  );
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Błąd połączenia z Supabase'));
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Brak wiersza default w parent_config — uruchom najpierw skrypt SQL.');
  }
  return rows[0];
}

export async function pullRemoteParentConfig(force = false) {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) return { updated: false };

  const res = await fetchWithTimeout(
    `${baseUrl}/rest/v1/parent_config?id=eq.default&select=*`,
    { method: 'GET', headers: buildHeaders(cfg.anonKey) }
  );
  if (!res.ok) return { updated: false };

  const rows = await res.json();
  const remote = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (!remote) return { updated: false };

  const local = loadParentConfig();
  const remoteTs = Date.parse(remote.updated_at || '') || 0;
  const localTs = Date.parse(local.updatedAt || '') || 0;
  if (force || !isParentCloudSignedIn() || remoteTs > localTs) {
    const before = JSON.stringify(getCloudSyncableParentConfig());
    applyRemoteParentConfig(remote);
    const after = JSON.stringify(getCloudSyncableParentConfig());
    return { updated: before !== after, remote };
  }
  return { updated: false, remote };
}

export async function pushRemoteParentConfig() {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) throw new Error('Chmura Supabase nie jest skonfigurowana.');

  const token = await ensureFreshParentToken();
  if (!token) throw new Error('Zaloguj się jako Rodzic, aby zapisać zdalne ustawienia w chmurze.');

  const payload = getCloudSyncableParentConfig();
  const res = await fetchWithTimeout(`${baseUrl}/rest/v1/parent_config?id=eq.default`, {
    method: 'PATCH',
    headers: buildHeaders(cfg.anonKey, token, { Prefer: 'return=representation' }),
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Błąd zapisu ustawień w chmurze'));

  const rows = await res.json();
  if (Array.isArray(rows) && rows.length === 0) {
    const ins = await fetchWithTimeout(`${baseUrl}/rest/v1/parent_config`, {
      method: 'POST',
      headers: buildHeaders(cfg.anonKey, token, { Prefer: 'return=representation' }),
      body: JSON.stringify({ id: 'default', ...payload })
    });
    if (!ins.ok) throw new Error(await parseErrorMessage(ins, 'Błąd tworzenia konfiguracji'));
  }
  return { ok: true };
}

// --- 3. Sesje (RPC save_session + kolejka offline + pobieranie) ---

export async function pushUnsyncedSessions() {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) return { pushed: 0, remaining: getUnsyncedSessions().length };

  const pending = getUnsyncedSessions();
  if (pending.length === 0) return { pushed: 0, remaining: 0 };

  const token = await ensureFreshParentToken();
  const syncedIds = [];
  for (const s of pending) {
    try {
      const res = await fetchWithTimeout(`${baseUrl}/rest/v1/rpc/save_session`, {
        method: 'POST',
        headers: buildHeaders(cfg.anonKey, token),
        body: JSON.stringify({ p_id: s.id, p_payload: { ...s, synced: true } })
      });
      if (res.ok) syncedIds.push(s.id);
    } catch {
      break;
    }
  }
  if (syncedIds.length > 0) markSessionsSynced(syncedIds);
  return { pushed: syncedIds.length, remaining: getUnsyncedSessions().length };
}

export async function fetchCloudSessions(limit = 150) {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) throw new Error('Chmura Supabase nie jest skonfigurowana.');

  const lim = Math.max(1, Math.min(300, Math.round(Number(limit) || 150)));
  const token = await ensureFreshParentToken();
  const res = await fetchWithTimeout(
    `${baseUrl}/rest/v1/sessions?select=id,created_at,payload&order=created_at.desc&limit=${lim}`,
    { method: 'GET', headers: buildHeaders(cfg.anonKey, token) }
  );
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Nie udało się pobrać sesji z chmury'));

  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => r && r.payload && typeof r.payload === 'object')
    .map((r) => ({ ...r.payload, id: r.id, synced: true }));
}

function mergeCloudSessionsIntoLocal(cloudList) {
  if (!Array.isArray(cloudList) || cloudList.length === 0) return 0;
  const localMap = new Map(loadSessions().map((s) => [s.id, s]));
  let added = 0;
  for (const cs of cloudList) {
    if (!cs || !cs.id) continue;
    const existing = localMap.get(cs.id);
    if (existing && existing.synced !== true) continue;
    if (existing && existing.fatigue === cs.fatigue && existing.note === cs.note) continue;
    if (!existing) added += 1;
    saveSession({ ...cs, synced: true });
  }
  return added;
}

// --- 4. Bezpieczny pełny merge pet_state + RPC save_pet_state ---

export async function syncPetState() {
  const cfg = loadCloudConfig();
  const baseUrl = normalizeSupabaseUrl(cfg.url);
  if (!baseUrl || !cfg.anonKey) return { synced: false, changedLocally: false };

  const token = await ensureFreshParentToken();
  const localPet = loadPetState();
  const localBeforeFp = stateFingerprint(localPet);

  const getRes = await fetchWithTimeout(
    `${baseUrl}/rest/v1/pet_state?id=eq.corka_8&select=revision,state`,
    { method: 'GET', headers: buildHeaders(cfg.anonKey, token) }
  );
  if (!getRes.ok) return { synced: false, changedLocally: false };

  const rows = await getRes.json();
  const remoteRow = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  let finalState = localPet;
  let shouldPush = false;

  if (remoteRow && remoteRow.state && typeof remoteRow.state === 'object') {
    const remoteRev = Math.max(0, Number(remoteRow.revision) || 0);
    const remoteWithRev = { ...remoteRow.state, revision: remoteRev };
    const remoteClean = mergePetStates(remoteWithRev, remoteWithRev);
    const merged = mergePetStates(localPet, remoteWithRev);

    const localHasNewer =
      localPet.revision > remoteRev ||
      stateFingerprint(merged) !== stateFingerprint(remoteClean);

    merged.revision = localHasNewer ? Math.max(localPet.revision, remoteRev) + 1 : Math.max(localPet.revision, remoteRev);
    shouldPush = localHasNewer;
    finalState = savePetState(merged, false);
  } else {
    finalState = savePetState({ ...localPet, revision: Math.max(1, localPet.revision) }, false);
    shouldPush = true;
  }

  const changedLocally = stateFingerprint(finalState) !== localBeforeFp;

  if (shouldPush) {
    const rpcRes = await fetchWithTimeout(`${baseUrl}/rest/v1/rpc/save_pet_state`, {
      method: 'POST',
      headers: buildHeaders(cfg.anonKey, token),
      body: JSON.stringify({ p_id: 'corka_8', p_rev: finalState.revision, p_state: finalState })
    });
    if (!rpcRes.ok) return { synced: false, changedLocally, petState: finalState };
  }
  return { synced: true, pushed: shouldPush, changedLocally, petState: finalState };
}

// --- 5. Pełna synchronizacja bez nakładania się wywołań ---

export function syncAll({ pullSessions = true, forceConfig = false } = {}) {
  if (!isCloudConfigured()) {
    return Promise.resolve({ ok: false, error: 'Chmura nie jest skonfigurowana.' });
  }
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const cfgRes = await pullRemoteParentConfig(forceConfig);
      const pushRes = await pushUnsyncedSessions();
      const petRes = await syncPetState();
      let pulledNew = 0;
      if (pullSessions) {
        try {
          pulledNew = mergeCloudSessionsIntoLocal(await fetchCloudSessions(150));
        } catch {
          // opcjonalne pobranie historii nie przerywa reszty
        }
      }
      saveCloudConfig({ lastSyncAt: new Date().toISOString() });
      return {
        ok: true,
        configUpdated: Boolean(cfgRes.updated),
        pushedSessions: pushRes.pushed,
        remainingUnsynced: pushRes.remaining,
        pulledSessions: pulledNew,
        petSynced: Boolean(petRes.synced),
        petChanged: Boolean(petRes.changedLocally)
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Błąd synchronizacji z chmury.' };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}