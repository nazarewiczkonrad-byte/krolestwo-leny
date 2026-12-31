/**
 * Królestwo Leny v18.2 — Panel Rodzica bez przewijania i bez kolizji napisów + TRYB BOGA
 * Zakładki: Alerty & OTA | Limity | Optyka | Chmura | Testy & Bóg | Inne
 * Spójne ikony Brawl / 2.5D HD (brawlIcon) zamiast surowych emoji na zakładkach i przyciskach.
 */

import {
  getTodayKey, loadParentConfig, saveParentConfig, loadPetState, loadSessions,
  getDailyLimitStatus, addBonusDailyMinutes, exportFullBackup,
  loadCloudConfig, saveCloudConfig, saveUiState, getUnsyncedSessions
} from './storage.js';
import {
  savePetState, createDefaultPetState, addDropShards, addChaosDrop, addPokemonPack, DROP_SHARDS_NEEDED
} from './petstate.js';
import { HEROES_CATALOG, HELPERS_CATALOG, PAIR_TRICKS_CATALOG } from './roster.js';
import { POKEMON_CARDS_CATALOG } from './pokemon_cards.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { openStarDropModal } from './drops.js';
import { openChaosDropModal } from './chaos_drop.js';
import { renderRoundVictoryScreen, renderDuelVictoryScreen } from './victory_ui.js';
import { openDailyWelcomeModal } from './welcome.js';
import {
  normalizeSupabaseUrl, isCloudConfigured, isParentCloudSignedIn,
  testCloudConnection, signInParent, signOutParent, pushRemoteParentConfig, syncAll
} from './cloud.js';
import { openDiagnosticsModal } from './diagnostics.js';
import {
  isNativeOtaAvailable, getInstalledOtaVersion, openOtaUpdateModal, resetOtaToBuiltin
} from './ota_updater.js';
import { brawlIcon } from './brawl_icons.js';
import { hapticTap, hapticChest } from './haptics.js';

let parentUnlocked = false;
let activeSetTab = 'alerts';
export function isParentUnlocked() { return parentUnlocked; }
export function lockParentPanel() { parentUnlocked = false; }

const QUALITY_OPTIONS = Object.freeze([
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'Wysoka' },
  { id: '2d',   label: '2D' }
]);

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function formatMinSec(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}
function formatSyncTime(iso) {
  if (!iso) return 'brak';
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function isGodModeActive(pet) {
  const allHeroesMax = HEROES_CATALOG.every((h) => pet?.roster?.heroes?.[h.id]?.unlocked && (pet?.roster?.heroes?.[h.id]?.power || 0) >= 11);
  const ownedCards = Object.keys(pet?.pokemonCards?.owned || {}).length;
  return allHeroesMax && ownedCards >= Math.max(10, POKEMON_CARDS_CATALOG.length - 5);
}

export function computeParentAlerts(sessionsList = loadSessions()) {
  const list = Array.isArray(sessionsList) ? sessionsList : [];
  const alerts = []; if (!list.length) return alerts;
  const nowMs = Date.now(); const d3 = 3 * 86400000; const d4 = 4 * 86400000; const d7 = 7 * 86400000;
  const tsOf = (s) => Date.parse(s?.timestamp || '') || 0;
  const last3d = list.filter((s) => tsOf(s) && (nowMs - tsOf(s)) <= d3);
  const last7d = list.filter((s) => tsOf(s) && (nowMs - tsOf(s)) <= d7);

  const tiredCount = last3d.filter((s) => (Number(s.fatigue) || 1) >= 4).length;
  if (tiredCount >= 2) alerts.push({ level: 'warn', text: `⚠️ W ostatnich 3 dniach ${tiredCount}× zaznaczono zmęczenie oczu.` });
  const lowAttCount = last3d.filter((s) => s.dataQuality === 'low_attention').length;
  if (lowAttCount >= 2) alerts.push({ level: 'info', text: `ℹ️ ${lowAttCount} rund w pośpiechu (nie nadpisały rekordów PL).` });
  const lateCount = last7d.filter((s) => { const h = Number(s.hourLocal); return Number.isFinite(h) && (h >= 20 || h < 5); }).length;
  if (lateCount >= 2) alerts.push({ level: 'info', text: `ℹ️ ${lateCount} sesji po 20:00 — sprawdź oświetlenie pokoju.` });
  const lastRg = list.filter((s) => (s.therapyMode || 'dichoptic') === 'dichoptic').reduce((mx, s) => Math.max(mx, tsOf(s)), 0);
  const lastPatch = list.filter((s) => s.therapyMode === 'patch').reduce((mx, s) => Math.max(mx, tsOf(s)), 0);
  if (lastRg > 0 && (nowMs - lastRg) > d4) alerts.push({ level: 'info', text: 'ℹ️ Ponad 4 dni od ostatniej rundy w okularach R/G.' });
  if (lastPatch > 0 && (nowMs - lastPatch) > d4) alerts.push({ level: 'info', text: 'ℹ️ Ponad 4 dni od ostatniej rundy z Matową Taśmą.' });
  return alerts;
}

function ensureSettingsStyles() {
  const existing = document.getElementById('kl-set-styles');
  if (existing) existing.remove();
  const style = document.createElement('style'); style.id = 'kl-set-styles';
  style.textContent = `
    .kl-set-wrap { display:flex; flex-direction:column; gap:6px; max-width:980px; width:100%; min-width:0; margin:0 auto; padding:0 0 6px; box-sizing:border-box; color:#f8f5ec; touch-action:manipulation; }
    .kl-sp-tabs { display:flex; gap:5px; overflow-x:auto; padding:1px 0; touch-action:pan-x; }
    .kl-sp-tab { appearance:none; flex:1 0 auto; display:inline-flex; align-items:center; justify-content:center; gap:5px; border:2px solid #090d1f; background:#192554; color:#dce6ff; border-radius:9px; padding:5px 9px; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:800; cursor:pointer; box-shadow:0 2px 0 #090d1f; white-space:nowrap; }
    .kl-sp-tab.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    .kl-sp-tab.god { border-color:#c084fc; color:#f0abfc; }
    .kl-sp-tab.god.active { background:linear-gradient(180deg,#e879f9,#7e22ce); color:#fff; }
    .kl-set-card { width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(26,38,82,.95),rgba(14,21,48,.97)); border:2.5px solid #090d1f; border-radius:14px; padding:9px 11px; box-shadow:0 4px 0 #0d1226; }
    .kl-sp-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6px 10px; }
    .kl-sp-item { background:rgba(10,16,38,.74); border:1.5px solid rgba(255,255,255,.11); border-radius:10px; padding:6px 9px; display:flex; align-items:center; justify-content:space-between; gap:8px; min-width:0; }
    .kl-sp-item.stack { flex-direction:column; align-items:stretch; justify-content:center; gap:5px; }
    .kl-sp-item.full { grid-column:1 / -1; }
    .kl-sp-lbl { min-width:0; flex:1; }
    .kl-sp-lbl strong { display:flex; align-items:center; gap:5px; font-size:0.76rem; color:#fff7e2; line-height:1.15; }
    .kl-sp-lbl span { display:block; font-size:0.65rem; color:#bcc9eb; margin-top:1px; line-height:1.22; }
    .kl-set-title { margin:0 0 6px; font-family:var(--sc-font,system-ui); font-size:0.96rem; font-weight:800; color:#ffe680; display:inline-flex; align-items:center; gap:6px; }
    .kl-set-sub { margin:2px 0 0; font-size:0.76rem; color:#c8d5f2; line-height:1.3; }
    .kl-set-ctrl { display:flex; align-items:center; gap:5px; flex-wrap:wrap; flex-shrink:0; }
    .kl-set-range { width:100px; accent-color:#ffd84d; cursor:pointer; }
    .kl-set-num { min-width:40px; text-align:right; font-weight:800; font-size:0.76rem; color:#ffe680; font-variant-numeric:tabular-nums; }
    .kl-set-switch { position:relative; display:inline-flex; align-items:center; width:44px; height:24px; cursor:pointer; flex-shrink:0; }
    .kl-set-switch input { opacity:0; width:0; height:0; }
    .kl-set-track { position:absolute; inset:0; border-radius:999px; background:rgba(95,112,152,.5); border:2px solid #090d1f; transition:background .16s; }
    .kl-set-track::after { content:''; position:absolute; top:2px; left:2px; width:16px; height:16px; border-radius:50%; background:#fff9eb; transition:transform .16s; }
    .kl-set-switch input:checked + .kl-set-track { background:linear-gradient(180deg,#ffe047,#e89012); }
    .kl-set-switch input:checked + .kl-set-track::after { transform:translateX(20px); }
    .kl-set-btn { appearance:none; display:inline-flex; align-items:center; justify-content:center; gap:4px; border:2px solid #090d1f; background:linear-gradient(180deg,#394f99,#213066); color:#fff9ea; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.71rem; padding:6px 8px; border-radius:9px; cursor:pointer; box-shadow:0 2.5px 0 #090d1f; line-height:1.15; text-align:center; }
    .kl-set-btn:active { transform:translateY(2px); box-shadow:0 0.5px 0 #090d1f; }
    .kl-set-btn:disabled { opacity:.5; cursor:not-allowed; }
    .kl-set-btn-gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1c1102; box-shadow:0 2.5px 0 #874104; }
    .kl-set-btn-red { background:linear-gradient(180deg,#fb7185,#be123c); color:#fff; box-shadow:0 2.5px 0 #4c0519; }
    .kl-set-btn-purp { background:linear-gradient(180deg,#e879f9,#7e22ce); color:#fff; box-shadow:0 2.5px 0 #3b0764; }
    .kl-set-btn-pressed { background:linear-gradient(180deg,#15803d,#14532d) !important; color:#dcfce7 !important; border-color:#4ade80 !important; box-shadow:inset 0 2px 5px rgba(0,0,0,.55) !important; transform:translateY(2px) !important; }
    .kl-set-pill { display:inline-flex; align-items:center; justify-content:center; gap:4px; padding:4px 8px; border-radius:8px; border:2px solid #090d1f; background:#19234a; color:#dbe5ff; font-size:0.72rem; font-weight:800; cursor:pointer; }
    .kl-set-pill.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    .kl-set-bar { width:100%; height:6px; border-radius:999px; background:rgba(0,0,0,.4); overflow:hidden; margin-top:3px; }
    .kl-set-bar-fill { height:100%; background:linear-gradient(90deg,#62e09a,#ffe047); }
    .kl-set-bar-fill-patch { height:100%; background:linear-gradient(90deg,#52d2ff,#ffe047); }
    .kl-set-warn { background:rgba(212,112,46,.22); border:2px solid #ffaa4c; border-radius:10px; padding:6px 9px; font-size:0.73rem; color:#ffe3bf; }
    .kl-set-info { background:rgba(66,142,235,.18); border:2px solid #6ec2ff; border-radius:10px; padding:6px 9px; font-size:0.73rem; color:#dcedff; }
    .kl-set-input { width:100%; box-sizing:border-box; background:rgba(9,14,30,.9); border:2px solid rgba(246,206,114,.4); border-radius:9px; color:#fff; padding:5px 8px; font-size:0.78rem; }
    .kl-set-time { background:rgba(9,14,30,.9); border:2px solid rgba(246,206,114,.45); border-radius:9px; color:#ffe680; padding:4px 7px; font-size:0.78rem; font-weight:800; }
    .kl-set-input-pin { width:88px; background:rgba(9,14,30,.9); border:2px solid rgba(246,206,114,.45); border-radius:9px; color:#fff; padding:5px 8px; font-size:0.86rem; text-align:center; letter-spacing:4px; }
    .kl-sp-testgrid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:5px; }
    .kl-sp-msg { min-height:14px; font-size:0.74rem; font-weight:800; color:#86efac; margin-top:4px; text-align:center; }
    .kl-sp-msg.err { color:#fca5a5; }
    .kl-pin-box { max-width:360px; margin:8px auto; text-align:center; display:flex; flex-direction:column; gap:10px; }
    .kl-pin-info { display:flex; flex-direction:column; align-items:center; }
    .kl-pin-dots { display:flex; justify-content:center; gap:14px; margin:12px 0 6px; }
    .kl-pin-dot { width:16px; height:16px; border-radius:50%; border:2px solid rgba(246,206,114,.75); background:rgba(10,16,34,.75); }
    .kl-pin-dot.filled { background:#ffe047; box-shadow:0 0 10px rgba(255,224,71,.65); }
    .kl-pin-pad { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
    .kl-pin-key { height:48px; border-radius:12px; border:2px solid #090d1f; background:linear-gradient(180deg,#2c3c75,#1a254d); box-shadow:0 3px 0 #090d1f; color:#fff6df; font-size:1.15rem; font-weight:800; cursor:pointer; }
    .kl-pin-err { min-height:18px; color:#ff9fa8; font-size:0.84rem; font-weight:800; }
    .kl-pin-modal-bg { position:fixed; inset:0; z-index:9990; background:rgba(6,10,24,.82); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:12px; }
    .kl-pin-modal-card { width:100%; max-width:420px; }
    @media (max-width: 680px) { .kl-sp-grid { grid-template-columns:1fr; } .kl-sp-testgrid { grid-template-columns:repeat(2,1fr); } }
    @media (max-height: 540px) and (orientation: landscape) {
      .kl-pin-modal-card { max-width: min(92vw, 580px); padding: 12px 16px !important; }
      .kl-pin-box { max-width:560px; margin:0 auto; display:grid; grid-template-columns:minmax(180px,1fr) 236px; align-items:center; gap:16px; text-align:left; }
      .kl-pin-info { align-items:flex-start; }
      .kl-pin-dots { justify-content:flex-start; margin:10px 0 4px; }
      .kl-pin-pad { gap:6px; }
      .kl-pin-key { height:40px; font-size:1.05rem; border-radius:10px; }
    }
  `;
  document.head.appendChild(style);
}

function mountPinPad(targetEl, { title, subtitle, showCancel = false, onSuccess, onCancel }) {
  const cfg = loadParentConfig(); let entered = ''; let errText = '';
  function renderPad() {
    const dots = [0, 1, 2, 3].map((i) => `<span class="kl-pin-dot ${i < entered.length ? 'filled' : ''}"></span>`).join('');
    targetEl.innerHTML = `<div class="kl-pin-box"><div class="kl-pin-info"><h3 class="kl-set-title">${brawlIcon('lock', 18)}<span>${escapeHtml(title || 'Strefa Rodzica')}</span></h3><p class="kl-set-sub">${escapeHtml(subtitle || 'Wpisz 4-cyfrowy PIN Rodzica (domyślny: 1234).')}</p><div class="kl-pin-dots">${dots}</div><div class="kl-pin-err">${escapeHtml(errText)}</div>${showCancel ? '<div style="margin-top:6px;"><button type="button" class="kl-set-btn" id="kl-pin-cancel">Anuluj</button></div>' : ''}</div><div class="kl-pin-pad">${['1','2','3','4','5','6','7','8','9','C','0','⌫'].map((k) => `<button type="button" class="kl-pin-key" data-key="${k}">${k}</button>`).join('')}</div></div>`;
    targetEl.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => handleKey(b.dataset.key)));
    targetEl.querySelector('#kl-pin-cancel')?.addEventListener('click', () => { cleanup(); onCancel?.(); });
  }
  function handleKey(key) {
    errText = ''; if (key === 'C') { entered = ''; renderPad(); return; }
    if (key === '⌫') { entered = entered.slice(0, -1); renderPad(); return; }
    if (/^\d$/.test(key) && entered.length < 4) {
      entered += key;
      if (entered.length === 4) {
        if (entered === cfg.parentPin) { parentUnlocked = true; cleanup(); onSuccess?.(); return; }
        errText = 'Nieprawidłowy PIN.'; entered = '';
      }
      renderPad();
    }
  }
  function onKeyDown(e) {
    if (e.key >= '0' && e.key <= '9') { e.preventDefault(); handleKey(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); handleKey('⌫'); }
    else if (e.key === 'Escape' && showCancel) { e.preventDefault(); cleanup(); onCancel?.(); }
  }
  function cleanup() { window.removeEventListener('keydown', onKeyDown); }
  window.addEventListener('keydown', onKeyDown); renderPad(); return cleanup;
}

export function openPinModal({ title = 'Potwierdzenie Rodzica', subtitle = '', onSuccess, onCancel } = {}) {
  ensureSettingsStyles();
  const overlay = document.createElement('div'); overlay.className = 'kl-pin-modal-bg';
  const card = document.createElement('div'); card.className = 'kl-set-card kl-pin-modal-card';
  overlay.appendChild(card); document.body.appendChild(overlay);
  const close = () => overlay.parentNode?.removeChild(overlay);
  mountPinPad(card, { title, subtitle: subtitle || 'Wpisz 4-cyfrowy PIN Rodzica.', showCancel: true, onSuccess: () => { close(); onSuccess?.(); }, onCancel: () => { close(); onCancel?.(); } });
}

function activateGodMode() {
  const pet = loadPetState();
  pet.coins = (pet.coins || 0) + 10000;
  pet.powerPoints = (pet.powerPoints || 0) + 5000;
  pet.emeralds = (pet.emeralds || 0) + 1000;
  pet.seasonPass.xp = Math.max(pet.seasonPass.xp || 0, 22000);
  pet.streakDays = Math.max(pet.streakDays || 0, 14);
  pet.streakFreezes = 3;
  pet.totalRounds = Math.max(pet.totalRounds || 0, 30);
  for (const h of HEROES_CATALOG) {
    pet.roster.heroes[h.id] = {
      ...(pet.roster.heroes[h.id] || {}), unlocked: true, power: 11,
      skin: pet.roster.heroes[h.id]?.skin || h.skins[0].id, ownedSkins: h.skins.map((s) => s.id),
      trophies: Math.max(pet.roster.heroes[h.id]?.trophies || 0, 1000),
      bestTrophies: Math.max(pet.roster.heroes[h.id]?.bestTrophies || 0, 1000),
      wins: Math.max(pet.roster.heroes[h.id]?.wins || 0, 40), prestige: 1,
      gadget: true, starPower: true, hyperAura: true
    };
  }
  for (const hp of HELPERS_CATALOG) {
    pet.roster.helpers[hp.id] = {
      ...(pet.roster.helpers[hp.id] || {}), unlocked: true, power: 11,
      skin: pet.roster.helpers[hp.id]?.skin || hp.skins[0].id, ownedSkins: hp.skins.map((s) => s.id),
      trophies: Math.max(pet.roster.helpers[hp.id]?.trophies || 0, 500),
      bestTrophies: Math.max(pet.roster.helpers[hp.id]?.bestTrophies || 0, 500),
      wins: Math.max(pet.roster.helpers[hp.id]?.wins || 0, 25), prestige: 0,
      gadget: true, starPower: true, hyperAura: true
    };
  }
  pet.roster.unlockedPairTricks = PAIR_TRICKS_CATALOG.map((t) => t.id);
  for (const c of POKEMON_CARDS_CATALOG) pet.pokemonCards.owned[c.id] = Math.max(1, pet.pokemonCards.owned[c.id] || 0);
  pet.pokemonCards.pinnedCardId = pet.pokemonCards.pinnedCardId || POKEMON_CARDS_CATALOG[0]?.id || null;
  savePetState(pet, true);
  addDropShards(DROP_SHARDS_NEEDED, { level: 9, stars: 3 });
  addChaosDrop('god_mode');
  addPokemonPack(3);
  if (isCloudConfigured()) syncPetState().catch(() => {});
}

function previewVictoryOverlay(kind = 'round') {
  const ov = document.createElement('div'); ov.style.zIndex = '10060'; document.body.appendChild(ov);
  let stop = () => {}; const close = () => { stop?.(); ov.remove(); };
  if (kind === 'duel') {
    stop = renderDuelVictoryScreen(ov, {
      pet: loadPetState(), rivalName: 'Tata', lenaScore: 420, lenaAcc: 96, rivalScore: 380, rivalAcc: 91,
      coopGain: 35, goalScore: 210, goalTarget: 400, h2h: { lena: 4, rival: 2 },
      onRematch: close, onExit: close
    });
  } else {
    stop = renderRoundVictoryScreen(ov, {
      isTest: true, valid: true, invalidReason: '', therapyMode: 'dichoptic',
      versusParent: false, rivalName: 'Tata', level: 5,
      session: { starsEarned: 3, accuracyPct: 96, hits: 24, misses: 1, medianReactionMs: 410, score: 340, plThresholdValue: null },
      reward: {
        petState: loadPetState(), xpGain: 38, coinGain: 48, powerPointsGain: 22, emeraldGain: 3,
        trophiesGain: 10, helperTrophiesGain: 5, streakBonus: 2, prestigeEarned: false,
        countedAsWin: true, dailyCapReached: false, winsToday: 3, levelAfter: 6, leveledUp: true,
        newScoreRecord: true, streakSavedByFreeze: false, shardsAfter: 5
      },
      queuedDrop: null, offerEase: false, lowAccEncourage: false, isPlGame: false,
      plLabel: '', plValFormatted: '', unlockedAll5Locks: false, unlockedNext: true, savedLocally: false,
      onFatigue: () => {}, onOpenDrop: () => {}, onDuelNext: close, onEase: close,
      onNextLevel: close, onAgain: close, onExit: close
    });
  }
}

export function renderSettingsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureSettingsStyles();
  let cleanupPin = null; let feedbackMsg = ''; let cloudMsg = ''; let cloudIsErr = false; let cloudBusy = false; let autoPushTimer = null; let resetArmed = false;
  const notifyChanged = () => callbacks.onChange?.(loadParentConfig());

  function scheduleCloudConfigPush() {
    if (!isCloudConfigured() || !isParentCloudSignedIn()) return;
    if (autoPushTimer !== null) window.clearTimeout(autoPushTimer);
    autoPushTimer = window.setTimeout(async () => {
      autoPushTimer = null;
      try { await pushRemoteParentConfig(); const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = 'Wysłano do chmury.'; } catch { /* ok */ }
    }, 850);
  }

  function downloadBackupJson() {
    const blob = new Blob([JSON.stringify(exportFullBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `krolestwo-leny-kopia-${getTodayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render() {
    if (cleanupPin) { cleanupPin(); cleanupPin = null; }
    if (!parentUnlocked) {
      container.innerHTML = `<div class="kl-set-wrap"><section class="kl-set-card kl-pin-host-card" id="kl-pin-host"></section></div>`;
      cleanupPin = mountPinPad(container.querySelector('#kl-pin-host'), {
        title: 'Panel Ustawień Rodzica',
        subtitle: 'Wpisz 4-cyfrowy PIN (domyślny: 1234).',
        onSuccess: () => render()
      });
      return;
    }

    const cfg = loadParentConfig(); const pet = loadPetState();
    const daily = getDailyLimitStatus(pet, cfg, 'dichoptic');
    const alerts = computeParentAlerts(loadSessions());
    const cld = loadCloudConfig(); const configured = isCloudConfigured(); const signedIn = isParentCloudSignedIn();
    const isNativeOta = isNativeOtaAvailable(); const otaVer = getInstalledOtaVersion();
    const godOn = isGodModeActive(pet);

    let bodyHtml = '';
    if (activeSetTab === 'alerts') {
      bodyHtml = `
        <div class="kl-sp-grid">
          <div class="kl-sp-item full">
            <div class="kl-sp-lbl"><strong>${brawlIcon('gear', 15)}<span>Aktualizacja Aplikacji (OTA)</span></strong><span>${isNativeOta ? 'Natywne Android .apk' : 'Przeglądarka WWW'} • Wersja: <b>${escapeHtml(otaVer === 'builtin' ? 'bazowa (.apk)' : otaVer)}</b></span></div>
            <div class="kl-set-ctrl">
              <button type="button" id="kl-ota-check" class="kl-set-btn kl-set-btn-gold">↻ Sprawdź i Zaktualizuj</button>
              ${isNativeOta && otaVer !== 'builtin' ? '<button type="button" id="kl-ota-reset" class="kl-set-btn">↩ Bazowa</button>' : ''}
            </div>
          </div>
          <div class="kl-sp-item">
            <div class="kl-sp-lbl"><strong>${brawlIcon('flame', 15)}<span>Seria i Tarcze</span></strong><span>Seria: <b>${pet.streakDays || 0} dni</b> • Tarcze: <b>×${pet.streakFreezes || 0}/3</b></span></div>
            <button type="button" id="kl-set-lock" class="kl-set-btn">${brawlIcon('lock', 14)}<span>Zablokuj</span></button>
          </div>
          <div class="kl-sp-item">
            <div class="kl-sp-lbl"><strong>${brawlIcon('glasses', 16)}<span>Dziś R/G: ${formatMinSec(daily.dichopticPlayedSec)} / ${daily.dichopticLimitMin}m</span></strong><span style="display:inline-flex;align-items:center;gap:4px;">${brawlIcon('patch', 13)}<span>Taśma: ${formatMinSec(daily.patchPlayedSec)} / ${daily.patchLimitMin}m</span></span></div>
          </div>
          <div class="full" style="display:flex;flex-direction:column;gap:5px;">
            ${alerts.length ? alerts.map((a) => `<div class="${a.level === 'warn' ? 'kl-set-warn' : 'kl-set-info'}">${escapeHtml(a.text)}</div>`).join('')
              : '<div class="kl-set-info">✅ Brak alertów — wszystkie sesje wyglądają stabilnie i higienicznie!</div>'}
          </div>
        </div>`;
    } else if (activeSetTab === 'limits') {
      bodyHtml = `
        <div class="kl-sp-grid">
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>${brawlIcon('glasses', 15)}<span>Limit R/G: ${formatMinSec(daily.dichopticPlayedSec)}</span></strong><div class="kl-set-bar"><div class="kl-set-bar-fill" style="width:${daily.dichopticPct}%;"></div></div></div><div class="kl-set-ctrl"><input id="kl-cfg-limit" class="kl-set-range" type="range" min="5" max="90" step="5" value="${cfg.dailyLimitMin}"/><span id="kl-cfg-limit-v" class="kl-set-num">${cfg.dailyLimitMin}m</span><button type="button" id="kl-cfg-add10" class="kl-set-btn">+10m</button></div></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>${brawlIcon('patch', 15)}<span>Limit Taśmy: ${formatMinSec(daily.patchPlayedSec)}</span></strong><div class="kl-set-bar"><div class="kl-set-bar-fill-patch" style="width:${daily.patchPct}%;"></div></div></div><div class="kl-set-ctrl"><input id="kl-cfg-patchlim" class="kl-set-range" type="range" min="5" max="45" step="5" value="${cfg.patchDailyLimitMin}"/><span id="kl-cfg-patchlim-v" class="kl-set-num">${cfg.patchDailyLimitMin}m</span><button type="button" id="kl-cfg-add10p" class="kl-set-btn">+10m</button></div></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Przerwa 20-20-20</strong><span>Między rundami</span></div><div class="kl-set-ctrl">${[180, 300, 600].map((sec) => `<button type="button" class="kl-set-pill ${cfg.breakIntervalSec === sec ? 'active' : ''}" data-break-sec="${sec}">${sec / 60}m</button>`).join('')}</div></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>${brawlIcon('sun', 14)}<span>Przypominajka</span></strong></div><div class="kl-set-ctrl"><input id="kl-cfg-remtime" class="kl-set-time" type="time" value="${escapeHtml(cfg.reminderTime || '17:30')}"/><label class="kl-set-switch"><input id="kl-cfg-remon" type="checkbox" ${cfg.reminderEnabled ? 'checked' : ''}/><span class="kl-set-track"></span></label></div></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>${brawlIcon('play', 14)}<span>Joystick mobilny</span></strong></div><label class="kl-set-switch"><input id="kl-cfg-joy" type="checkbox" ${cfg.joystickEnabled !== false ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Przełączanie R/G ↔ Taśma</strong></div><label class="kl-set-switch"><input id="kl-cfg-selfmode" type="checkbox" ${cfg.allowSelfModeSwitch ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item full"><div class="kl-sp-lbl"><strong>${brawlIcon('star', 14)}<span>Jakość 3D (Dropy / Lobby)</span></strong></div><div class="kl-set-ctrl">${QUALITY_OPTIONS.map((q) => `<button type="button" class="kl-set-pill ${(cfg.quality3d || 'auto') === q.id ? 'active' : ''}" data-q3d="${q.id}">${q.label}</button>`).join('')}</div></div>
        </div>`;
    } else if (activeSetTab === 'optics') {
      bodyHtml = `
        <div class="kl-sp-grid">
          <div class="kl-sp-item full"><div class="kl-sp-lbl"><strong>Kontrast Oka Prawego (Czerwony)</strong><span>20–100% (domyślnie 60%)</span></div><div class="kl-set-ctrl"><input id="kl-cfg-contrast" class="kl-set-range" style="width:160px;" type="range" min="20" max="100" value="${cfg.rightEyeContrast}"/><span id="kl-cfg-contrast-v" class="kl-set-num">${cfg.rightEyeContrast}%</span></div></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Skalowanie jasności Oka L</strong><span>Poz. 1–10</span></div><label class="kl-set-switch"><input id="kl-cfg-scale-l" type="checkbox" ${cfg.scaleTargetContrast ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Auto-Balans (R/G)</strong></div><label class="kl-set-switch"><input id="kl-cfg-autobal" type="checkbox" ${cfg.autoBalance ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Czas rundy</strong></div><div class="kl-set-ctrl">${[30, 45, 60].map((sec) => `<button type="button" class="kl-set-pill ${cfg.roundDurationSec === sec ? 'active' : ''}" data-round-sec="${sec}">${sec}s</button>`).join('')}</div></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Test 4 Kształtów</strong><span>Przed rundą R/G</span></div><label class="kl-set-switch"><input id="kl-cfg-4shape" type="checkbox" ${cfg.requireFourShapeTest ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Rotacja ról L/P</strong><span>Domyślnie zablokowana</span></div><label class="kl-set-switch"><input id="kl-cfg-allow-rot" type="checkbox" ${cfg.allowRoleRotation ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          ${cfg.allowRoleRotation ? `<div class="kl-sp-item"><div class="kl-sp-lbl"><strong>⚠️ Zamień L ↔ P</strong></div><label class="kl-set-switch"><input id="kl-cfg-swapped" type="checkbox" ${cfg.rolesSwapped ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>` : ''}
        </div>`;
    } else if (activeSetTab === 'cloud') {
      bodyHtml = `
        <div class="kl-sp-grid">
          <div class="kl-sp-item full"><span>Status: <b>${configured ? '🟢 Połączona' : '⚪ Lokalna'}</b> &bull; Sync: <b>${escapeHtml(formatSyncTime(cld.lastSyncAt))}</b> &bull; Kolejka: <b>${getUnsyncedSessions().length}</b></span><button type="button" id="kl-cld-sync" class="kl-set-btn kl-set-btn-gold" ${cloudBusy ? 'disabled' : ''}>${cloudBusy ? 'Łączenie...' : '↻ Synchronizuj'}</button></div>
          <div><input id="kl-cld-url" class="kl-set-input" type="url" placeholder="https://xxxx.supabase.co" value="${escapeHtml(cld.url)}"/></div>
          <div><input id="kl-cld-key" class="kl-set-input" type="password" placeholder="Publishable key" value="${escapeHtml(cld.anonKey)}"/></div>
          <div class="full kl-set-ctrl"><button type="button" id="kl-cld-save" class="kl-set-btn" ${cloudBusy ? 'disabled' : ''}>Zapisz klucz</button>
            ${signedIn ? `<span style="font-size:0.76rem;color:#86efac;">🟢 ${escapeHtml(cld.email || 'Rodzic')}</span><button type="button" id="kl-cld-pushcfg" class="kl-set-btn kl-set-btn-gold">${brawlIcon('glasses', 14)}<span>Wyślij R/G</span></button><button type="button" id="kl-cld-logout" class="kl-set-btn">Wyloguj</button>` : ''}
          </div>
          ${!signedIn ? `<div><input id="kl-cld-email" class="kl-set-input" type="email" placeholder="E-mail Rodzica" value="${escapeHtml(cld.email)}"/></div><div class="kl-set-ctrl"><input id="kl-cld-pass" class="kl-set-input" style="flex:1;" type="password" placeholder="Hasło"/><button type="button" id="kl-cld-login" class="kl-set-btn">${brawlIcon('lock', 14)}<span>Zaloguj</span></button></div>` : ''}
          <div class="full kl-sp-msg ${cloudIsErr ? 'err' : ''}">${escapeHtml(cloudMsg)}</div>
        </div>`;
    } else if (activeSetTab === 'tests') {
      bodyHtml = `
        <div class="kl-sp-grid">
          <div class="kl-sp-item full" style="border-color:${godOn ? '#4ade80' : '#c084fc'};background:${godOn ? 'rgba(21,128,61,.26)' : 'rgba(88,28,135,.32)'};">
            <div class="kl-sp-lbl"><strong>${brawlIcon('power', 15)}<span>${godOn ? 'TRYB BOGA AKTYWNY!' : 'TRYB BOGA (1 kliknięciem!)'}</span></strong><span>Postacie (Moc 11), skiny, sztuczki, ${POKEMON_CARDS_CATALOG.length} Kart, +10000 Monet, +5000 Mocy, +1000 Emeraldów, Dropy i Paczki.</span></div>
            <button type="button" id="kl-god-mode" class="kl-set-btn ${godOn ? 'kl-set-btn-pressed' : 'kl-set-btn-purp'}">${godOn ? '✓ AKTYWNY' : `${brawlIcon('power', 14)}<span>AKTYWUJ</span>`}</button>
          </div>
          <div class="kl-sp-item stack">
            <div class="kl-sp-lbl"><strong>${brawlIcon('play', 14)}<span>Podgląd animacji:</span></strong></div>
            <div class="kl-sp-testgrid">
              <button type="button" class="kl-set-btn" id="kl-t-win">${brawlIcon('trophy', 14)}<span>Wygrana</span></button>
              <button type="button" class="kl-set-btn" id="kl-t-duel">${brawlIcon('shield', 14)}<span>Pojedynek</span></button>
              <button type="button" class="kl-set-btn" id="kl-t-drop">${brawlIcon('drop', 14)}<span>Drop</span></button>
              <button type="button" class="kl-set-btn" id="kl-t-chaos">${brawlIcon('chaos', 14)}<span>Chaos</span></button>
              <button type="button" class="kl-set-btn" id="kl-t-pack">${brawlIcon('pack', 14)}<span>Paczka</span></button>
              <button type="button" class="kl-set-btn" id="kl-t-daily">${brawlIcon('chest', 14)}<span>Dzień „?”</span></button>
            </div>
          </div>
          <div class="kl-sp-item stack">
            <div class="kl-sp-lbl"><strong>${brawlIcon('bolt', 14)}<span>Szybkie doładowanie & Reset:</span></strong></div>
            <div class="kl-set-ctrl" style="width:100%;">
              <button type="button" class="kl-set-btn kl-set-btn-gold" style="flex:1;" id="kl-t-cur"><span>+500</span>${brawlIcon('coin', 13)}<span>+200</span>${brawlIcon('power', 13)}<span>+50</span>${brawlIcon('gem', 13)}</button>
              <button type="button" class="kl-set-btn" id="kl-t-trp"><span>+100</span>${brawlIcon('trophy', 13)}</button>
              <button type="button" class="kl-set-btn" id="kl-t-xp">+500 XP</button>
            </div>
            <button type="button" class="kl-set-btn kl-set-btn-red" style="width:100%;" id="kl-t-reset">${resetArmed ? '⚠️ KLIKNIJ DRUGI RAZ: ZERUJ WSZYSTKO!' : 'Zresetuj cały progres'}</button>
          </div>
        </div>`;
    } else {
      bodyHtml = `
        <div class="kl-sp-grid">
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>${brawlIcon('gear', 14)}<span>Diagnostyk Ekranu / FPS</span></strong></div><button type="button" id="kl-cfg-diag" class="kl-set-btn kl-set-btn-gold">Otwórz</button></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>${brawlIcon('quests', 14)}<span>Kopia zapasowa JSON</span></strong></div><button type="button" id="kl-cfg-export" class="kl-set-btn">Pobierz JSON</button></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Tryb Testowy Rodzica</strong><span>Bez zapisu statystyk Leny</span></div><label class="kl-set-switch"><input id="kl-cfg-testmode" type="checkbox" ${cfg.testMode ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item"><div class="kl-sp-lbl"><strong>Odblokuj 10 poziomów gier</strong></div><label class="kl-set-switch"><input id="kl-cfg-unlock-lvl" type="checkbox" ${cfg.unlockAllLevels ? 'checked' : ''}/><span class="kl-set-track"></span></label></div>
          <div class="kl-sp-item full"><div class="kl-sp-lbl"><strong>Zmiana 4-cyfrowego PIN-u</strong></div><div class="kl-set-ctrl"><input id="kl-cfg-newpin" class="kl-set-input-pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••"/><button type="button" id="kl-cfg-savepin" class="kl-set-btn">Zmień PIN</button></div></div>
        </div>`;
    }

    container.innerHTML = `
      <div class="kl-set-wrap">
        ${cfg.testMode ? '<div class="kl-set-warn">⚠️ <strong>TRYB TESTOWY AKTYWNY</strong></div>' : ''}
        <div class="kl-sp-tabs">
          <button type="button" class="kl-sp-tab ${activeSetTab === 'alerts' ? 'active' : ''}" data-stab="alerts">${brawlIcon('shield', 15)}<span>Alerty & OTA</span></button>
          <button type="button" class="kl-sp-tab ${activeSetTab === 'limits' ? 'active' : ''}" data-stab="limits">${brawlIcon('quests', 15)}<span>Limity</span></button>
          <button type="button" class="kl-sp-tab ${activeSetTab === 'optics' ? 'active' : ''}" data-stab="optics">${brawlIcon('glasses', 15)}<span>Optyka</span></button>
          <button type="button" class="kl-sp-tab ${activeSetTab === 'cloud' ? 'active' : ''}" data-stab="cloud">${brawlIcon('bubble', 15)}<span>Chmura</span></button>
          <button type="button" class="kl-sp-tab god ${activeSetTab === 'tests' ? 'active' : ''}" data-stab="tests">${brawlIcon('trick', 15)}<span>Testy & Bóg</span></button>
          <button type="button" class="kl-sp-tab ${activeSetTab === 'other' ? 'active' : ''}" data-stab="other">${brawlIcon('gear', 15)}<span>Inne</span></button>
        </div>
        <section class="kl-set-card">
          ${bodyHtml}
          <div id="kl-set-feedback" class="kl-sp-msg">${escapeHtml(feedbackMsg)}</div>
        </section>
      </div>`;
    bindEvents();
  }

  function saveCloudInputsFromDom() {
    saveCloudConfig({ url: normalizeSupabaseUrl(container.querySelector('#kl-cld-url')?.value || ''), anonKey: String(container.querySelector('#kl-cld-key')?.value || '').trim() });
  }

  function bindEvents() {
    const saveAndNotify = (patch, msg = '', rerender = false, syncCloud = false) => {
      saveParentConfig(patch); feedbackMsg = msg;
      const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = feedbackMsg;
      notifyChanged(); if (syncCloud) scheduleCloudConfigPush(); if (rerender) render();
    };
    container.querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => {
      hapticTap(); activeSetTab = b.dataset.stab; resetArmed = false; feedbackMsg = ''; render();
    }));
    container.querySelector('#kl-set-lock')?.addEventListener('click', () => { lockParentPanel(); render(); });
    container.querySelector('#kl-cfg-diag')?.addEventListener('click', () => openDiagnosticsModal());
    container.querySelector('#kl-ota-check')?.addEventListener('click', () => openOtaUpdateModal());
    container.querySelector('#kl-ota-reset')?.addEventListener('click', async () => { const ok = await resetOtaToBuiltin(); if (!ok) { feedbackMsg = 'Nie udało się przywrócić bazy.'; render(); } });

    const bindRange = (id, vid, suffix, key, syncCloud) => {
      const el = container.querySelector(`#${id}`); const lbl = container.querySelector(`#${vid}`);
      el?.addEventListener('input', () => { const val = Number(el.value); if (lbl) lbl.textContent = `${val}${suffix}`; saveAndNotify({ [key]: val }, '', false, syncCloud); });
    };
    bindRange('kl-cfg-limit', 'kl-cfg-limit-v', 'm', 'dailyLimitMin', true);
    bindRange('kl-cfg-patchlim', 'kl-cfg-patchlim-v', 'm', 'patchDailyLimitMin', false);
    bindRange('kl-cfg-contrast', 'kl-cfg-contrast-v', '%', 'rightEyeContrast', true);

    container.querySelector('#kl-cfg-add10')?.addEventListener('click', () => { addBonusDailyMinutes(10, 'dichoptic'); feedbackMsg = '+10 min (R/G).'; notifyChanged(); render(); });
    container.querySelector('#kl-cfg-add10p')?.addEventListener('click', () => { addBonusDailyMinutes(10, 'patch'); feedbackMsg = '+10 min (Taśma).'; notifyChanged(); render(); });
    container.querySelectorAll('[data-break-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ breakIntervalSec: Number(b.dataset.breakSec) }, 'Zmieniono 20-20-20.', true)));
    container.querySelectorAll('[data-round-sec]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ roundDurationSec: Number(b.dataset.roundSec) }, 'Zmieniono czas rundy.', true)));
    container.querySelectorAll('[data-q3d]').forEach((b) => b.addEventListener('click', () => saveAndNotify({ quality3d: b.dataset.q3d }, 'Zapisano jakość 3D.', true)));
    container.querySelector('#kl-cfg-remon')?.addEventListener('change', (e) => saveAndNotify({ reminderEnabled: e.target.checked }, 'Zapisano przypominajkę.'));
    container.querySelector('#kl-cfg-remtime')?.addEventListener('change', (e) => saveAndNotify({ reminderTime: e.target.value || '17:30' }, 'Zapisano godzinę.'));
    container.querySelector('#kl-cfg-joy')?.addEventListener('change', (e) => saveAndNotify({ joystickEnabled: e.target.checked }, 'Zapisano joystick.'));
    container.querySelector('#kl-cfg-selfmode')?.addEventListener('change', (e) => saveAndNotify({ allowSelfModeSwitch: e.target.checked }, 'Zapisano przełączanie trybów.'));
    container.querySelector('#kl-cfg-scale-l')?.addEventListener('change', (e) => saveAndNotify({ scaleTargetContrast: e.target.checked }, 'Zapisano skalowanie.', false, true));
    container.querySelector('#kl-cfg-autobal')?.addEventListener('change', (e) => saveAndNotify({ autoBalance: e.target.checked }, 'Zapisano Auto-Balans.', false, true));
    container.querySelector('#kl-cfg-4shape')?.addEventListener('change', (e) => saveAndNotify({ requireFourShapeTest: e.target.checked }, 'Zapisano Test 4 Kształtów.'));
    container.querySelector('#kl-cfg-allow-rot')?.addEventListener('change', (e) => { const allow = e.target.checked; saveAndNotify({ allowRoleRotation: allow, rolesSwapped: allow ? loadParentConfig().rolesSwapped : false }, 'Zapisano rotację.', true, true); });
    container.querySelector('#kl-cfg-swapped')?.addEventListener('change', (e) => saveAndNotify({ rolesSwapped: e.target.checked }, 'Zmieniono kanały L/P.'));
    container.querySelector('#kl-cfg-testmode')?.addEventListener('change', (e) => saveAndNotify({ testMode: e.target.checked }, 'Zapisano Tryb Testowy.', true));
    container.querySelector('#kl-cfg-unlock-lvl')?.addEventListener('change', (e) => saveAndNotify({ unlockAllLevels: e.target.checked }, 'Zapisano poziomy.'));

    container.querySelector('#kl-cld-save')?.addEventListener('click', () => { saveCloudInputsFromDom(); cloudIsErr = false; cloudMsg = 'Zapisano adres i klucz.'; notifyChanged(); render(); });
    container.querySelector('#kl-cld-sync')?.addEventListener('click', async () => {
      saveCloudInputsFromDom(); cloudBusy = true; cloudIsErr = false; cloudMsg = 'Łączenie...'; render();
      try { await testCloudConnection(); const res = await syncAll({ pullSessions: true, forceConfig: !isParentCloudSignedIn() }); if (!res.ok) throw new Error(res.error); cloudMsg = `✅ Wysłano: ${res.pushedSessions}, pobrano: ${res.pulledSessions}.`; notifyChanged(); }
      catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; } finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-login')?.addEventListener('click', async () => {
      saveCloudInputsFromDom(); cloudBusy = true; cloudIsErr = false; cloudMsg = 'Logowanie...'; render();
      try { const info = await signInParent(container.querySelector('#kl-cld-email')?.value || '', container.querySelector('#kl-cld-pass')?.value || ''); cloudMsg = `✅ Zalogowano (${info.email}).`; notifyChanged(); }
      catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; } finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-pushcfg')?.addEventListener('click', async () => {
      cloudBusy = true; cloudIsErr = false; cloudMsg = 'Wysyłanie...'; render();
      try { await pushRemoteParentConfig(); cloudMsg = '✅ Wysłano R/G!'; } catch (err) { cloudIsErr = true; cloudMsg = `⚠️ ${err?.message || 'Błąd.'}`; } finally { cloudBusy = false; render(); }
    });
    container.querySelector('#kl-cld-logout')?.addEventListener('click', async () => { cloudBusy = true; render(); await signOutParent(); cloudBusy = false; cloudIsErr = false; cloudMsg = 'Wylogowano.'; render(); });

    container.querySelector('#kl-god-mode')?.addEventListener('click', () => {
      hapticChest(); activateGodMode(); feedbackMsg = 'TRYB BOGA AKTYWNY! Wszystko odblokowane!'; notifyChanged(); render();
    });
    container.querySelector('#kl-t-win')?.addEventListener('click', () => { hapticTap(); previewVictoryOverlay('round'); });
    container.querySelector('#kl-t-duel')?.addEventListener('click', () => { hapticTap(); previewVictoryOverlay('duel'); });
    container.querySelector('#kl-t-drop')?.addEventListener('click', () => {
      hapticTap(); addDropShards(DROP_SHARDS_NEEDED, { level: 7, stars: 3 });
      openStarDropModal({ onComplete: () => { notifyChanged(); render(); } });
    });
    container.querySelector('#kl-t-chaos')?.addEventListener('click', () => {
      hapticTap(); addChaosDrop('test');
      openChaosDropModal({ onComplete: () => { notifyChanged(); render(); } });
    });
    container.querySelector('#kl-t-pack')?.addEventListener('click', () => {
      hapticTap(); openPokemonPackModal({ consumeInventory: false, onDone: () => { notifyChanged(); render(); } });
    });
    container.querySelector('#kl-t-daily')?.addEventListener('click', () => {
      hapticTap(); const p = loadPetState(); p.daily.welcomeClaimedDate = ''; savePetState(p, false);
      saveUiState({ lastWelcomeDate: '' });
      openDailyWelcomeModal({ onClaimed: () => { notifyChanged(); render(); } });
    });
    container.querySelector('#kl-t-cur')?.addEventListener('click', () => {
      hapticChest(); const p = loadPetState(); p.coins += 500; p.powerPoints += 200; p.emeralds += 50; savePetState(p, true);
      feedbackMsg = 'Dodano +500 Monet, +200 Mocy i +50 Emeraldów!'; notifyChanged(); render();
    });
    container.querySelector('#kl-t-trp')?.addEventListener('click', () => {
      hapticChest(); const p = loadPetState(); const id = p.roster.activeHero || 'lena';
      if (p.roster.heroes[id]) { p.roster.heroes[id].trophies += 100; p.roster.heroes[id].bestTrophies = Math.max(p.roster.heroes[id].bestTrophies || 0, p.roster.heroes[id].trophies); }
      savePetState(p, true); feedbackMsg = 'Dodano +100 Pucharków!'; notifyChanged(); render();
    });
    container.querySelector('#kl-t-xp')?.addEventListener('click', () => {
      hapticChest(); const p = loadPetState(); p.seasonPass.xp += 500; savePetState(p, true);
      feedbackMsg = 'Dodano +500 XP Karnetu!'; notifyChanged(); render();
    });
    container.querySelector('#kl-t-reset')?.addEventListener('click', () => {
      if (!resetArmed) { resetArmed = true; feedbackMsg = 'Kliknij jeszcze raz, aby zresetować CAŁY progres!'; render(); return; }
      const fresh = createDefaultPetState();
      fresh.revision = (loadPetState().revision || 0) + 1;
      savePetState(fresh, false);
      saveUiState({ lastWelcomeDate: '' });
      resetArmed = false; feedbackMsg = '✅ Progres zresetowany do zera!';
      if (isCloudConfigured()) syncPetState().catch(() => {});
      notifyChanged(); render();
    });

    container.querySelector('#kl-cfg-savepin')?.addEventListener('click', () => {
      const inp = container.querySelector('#kl-cfg-newpin'); const pin = String(inp?.value || '').replace(/\D/g, '');
      const fb = container.querySelector('#kl-set-feedback'); if (pin.length !== 4) { if (fb) fb.textContent = 'PIN musi mieć 4 cyfry.'; return; }
      saveParentConfig({ parentPin: pin }); if (inp) inp.value = ''; feedbackMsg = 'Zapisano nowy PIN.'; if (fb) fb.textContent = feedbackMsg;
    });
    container.querySelector('#kl-cfg-export')?.addEventListener('click', () => { downloadBackupJson(); feedbackMsg = 'Pobrano kopię JSON.'; const fb = container.querySelector('#kl-set-feedback'); if (fb) fb.textContent = feedbackMsg; });
  }

  render();
  return function destroy() { if (cleanupPin) { cleanupPin(); cleanupPin = null; } if (autoPushTimer !== null) { window.clearTimeout(autoPushTimer); autoPushTimer = null; } };
}