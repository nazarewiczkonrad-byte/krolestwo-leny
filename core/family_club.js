/**
 * Królestwo Leny v10.0 — Klub Rodzinny 1:1 „Sunset Orange Team Lobby” (Screen 6!)
 * Krok 8 v10 | Ekran starcia VS + Wspólny Cel Tygodnia (400 pkt -> 3D Drop + Tytuł) + Cicha Przypominajka
 */

import {
  clamp, getTodayKey, loadParentConfig, loadPetState, savePetState,
  addDropShards, DROP_SHARDS_NEEDED
} from './storage.js';
import { buildPlayerCardHtml } from './playercard.js';
import { openRewardRevealModal } from './drops.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { showFloatingBanner } from './ui_juice.js';

export const FAMILY_RIVALS = Object.freeze([
  { id: 'Mama',    ico: '👩', col: '#ff5ca8' },
  { id: 'Tata',    ico: '👨', col: '#38bdf8' },
  { id: 'Babcia',  ico: '👵', col: '#c084fc' },
  { id: 'Dziadek', ico: '👴', col: '#fbbf24' },
  { id: 'Brat',    ico: '👦', col: '#4ade80' },
  { id: 'Siostra', ico: '👧', col: '#fb7185' }
]);

const RIVAL_KEY = 'kl_last_rival_v1';
const REM_KEY = 'kl_rem_shown_v1';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function getLastRivalName() {
  try {
    const saved = window.localStorage.getItem(RIVAL_KEY);
    if (saved && FAMILY_RIVALS.some((r) => r.id === saved)) return saved;
  } catch { /* ok */ }
  return 'Mama';
}

export function setLastRivalName(name) {
  const clean = FAMILY_RIVALS.some((r) => r.id === name) ? name : 'Mama';
  try { window.localStorage.setItem(RIVAL_KEY, clean); } catch { /* ok */ }
  return clean;
}

export function claimFamilyGoalReward() {
  const pet = loadPetState();
  const goal = pet.familyGoal || { score: 0, target: 400, claimed: false };
  if (goal.claimed || goal.score < goal.target) return null;
  pet.familyGoal.claimed = true;
  pet.emeralds += 60;
  if (!pet.playerCard.unlockedTitles.includes('Bohaterka Rodziny')) {
    pet.playerCard.unlockedTitles.push('Bohaterka Rodziny');
  }
  savePetState(pet, true);
  const sh = addDropShards(DROP_SHARDS_NEEDED, { level: 8, stars: 3 });
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { pet: sh.pet, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0 };
}

function ensureFamilyStyles() {
  let s = document.getElementById('kl-fam-styles');
  if (!s) { s = document.createElement('style'); s.id = 'kl-fam-styles'; document.head.appendChild(s); }
  s.textContent = `
    .kl-fam-bg { position:fixed; inset:0; z-index:10045; display:flex; flex-direction:column; justify-content:space-between; padding:max(10px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); box-sizing:border-box; overflow-y:auto; color:#fff; }
    .kl-fam-top { display:flex; align-items:center; justify-content:space-between; gap:10px; }
    .kl-fam-title { margin:0; font-family:var(--sc-font,system-ui); font-size:clamp(1.2rem,3vw,1.75rem); font-weight:900; font-style:italic; text-transform:uppercase; color:#fff; text-shadow:-2.5px -2.5px 0 #090d1f,2.5px -2.5px 0 #090d1f,-2.5px 2.5px 0 #090d1f,2.5px 2.5px 0 #090d1f,0 4px 0 #090d1f; display:inline-flex; align-items:center; gap:8px; }
    .kl-fam-center { flex:1 1 auto; display:flex; flex-direction:column; justify-content:center; gap:12px; width:100%; max-width:860px; margin:0 auto; padding:6px 0; }
    .kl-fam-vs { display:grid; grid-template-columns:1fr auto 1fr; gap:12px; align-items:center; }
    .kl-fam-vs-tag { font-family:var(--sc-font,system-ui); font-size:1.85rem; font-weight:900; font-style:italic; color:#ffe84d; text-shadow:-3px -3px 0 #090d1f,3px -3px 0 #090d1f,-3px 3px 0 #090d1f,3px 3px 0 #090d1f,0 5px 0 #090d1f; padding:0 4px; }
    .kl-fam-rival-card { border-radius:16px; border:4px solid #090d1f; background:linear-gradient(180deg,#1a3378,#0f1f4d); padding:12px 14px; display:flex; align-items:center; gap:12px; box-shadow:0 6px 0 #090d1f,inset 0 3px 0 rgba(255,255,255,.22); }
    .kl-fam-rival-av { width:52px; height:52px; border-radius:13px; border:3px solid #090d1f; display:flex; align-items:center; justify-content:center; font-size:2rem; flex-shrink:0; box-shadow:0 3px 0 #090d1f; }
    .kl-fam-rivals { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:8px; }
    .kl-fam-rbtn { appearance:none; border:3.5px solid #090d1f; background:linear-gradient(180deg,#2b4ca3,#152863); color:#fff; border-radius:13px; padding:8px 4px; display:flex; flex-direction:column; align-items:center; gap:2px; cursor:pointer; font-family:var(--sc-font,system-ui); font-weight:900; font-size:0.74rem; text-transform:uppercase; box-shadow:0 4px 0 #090d1f; transform:skewX(-5deg); }
    .kl-fam-rbtn.active { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; box-shadow:0 4px 0 #873e03; transform:skewX(-5deg) translateY(-2px); }
    .kl-fam-foot { display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; max-width:860px; margin:0 auto; flex-wrap:wrap; }
    .kl-fam-btn { appearance:none; min-width:140px; height:54px; border:3.5px solid #090d1f; border-radius:14px; padding:0 22px; font-family:var(--sc-font,system-ui); font-weight:900; font-size:1.12rem; text-transform:uppercase; cursor:pointer; transform:skewX(-7deg); display:inline-flex; align-items:center; justify-content:center; gap:7px; }
    .kl-fam-btn > span { transform:skewX(7deg); display:inline-flex; align-items:center; gap:7px; }
    .kl-fam-btn:active { transform:skewX(-7deg) translateY(3px); }
    .kl-coop-card { background:linear-gradient(180deg,#e0610d,#b53f06) !important; border:4px solid #090d1f !important; border-radius:16px !important; padding:12px 15px; display:flex; flex-direction:column; gap:7px; box-shadow:0 6px 0 #090d1f,inset 0 3px 0 rgba(255,255,255,.28) !important; }
    .kl-coop-bar { width:100%; height:11px; border-radius:999px; background:#090d1f; border:2px solid #090d1f; overflow:hidden; }
    .kl-coop-fill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); transition:width .25s ease; }
    @media (max-width: 580px) { .kl-fam-vs { grid-template-columns:1fr; text-align:center; } .kl-fam-rivals { grid-template-columns:repeat(3,1fr); } .kl-fam-vs-tag { font-size:1.25rem; } }
    @media (max-height: 430px) { .kl-fam-btn { height:46px; font-size:0.96rem; } .kl-fam-rbtn { padding:6px 3px; } }
  `;
}

/**
 * Pełnoekranowe pomarańczowe Team Lobby VS (1:1 Screen 6!)
 */
export function openFamilyDuelModal({ gameName = 'Pojedynek', gameIcon = '⚔️', onStart, onCancel } = {}) {
  ensureFamilyStyles();
  let selected = getLastRivalName();
  const overlay = document.createElement('div');
  overlay.className = 'kl-fam-bg sc-bg-orange';
  document.body.appendChild(overlay);
  const close = () => overlay.remove();

  function render() {
    const pet = loadPetState();
    const rivalObj = FAMILY_RIVALS.find((r) => r.id === selected) || FAMILY_RIVALS[0];
    const h2h = pet.familyRivals?.[selected] || { lena: 0, rival: 0 };

    overlay.innerHTML = `
      <div class="kl-fam-top">
        <button type="button" class="sc-wg-navbtn" id="kl-fam-back" aria-label="Wróć">${brawlIcon('back', 22)}</button>
        <h2 class="kl-fam-title">${brawlIcon('friends', 26)} ${escapeHtml(gameIcon)} ${escapeHtml(gameName)}</h2>
        <span class="kl-pou-pill" style="background:#090d1f;color:#ffe84d;border-color:#ffe84d;">30s • 1v1</span>
      </div>
      <div class="kl-fam-center">
        <div class="kl-fam-vs">
          ${buildPlayerCardHtml(pet, { compact: false })}
          <div class="kl-fam-vs-tag">VS</div>
          <div class="kl-fam-rival-card" style="border-color:${rivalObj.col};">
            <div class="kl-fam-rival-av" style="background:${rivalObj.col};">${rivalObj.ico}</div>
            <div>
              <div style="font-family:var(--sc-font,system-ui);font-size:1.05rem;font-weight:900;color:#fff;text-shadow:0 2px 0 #090d1f;">${escapeHtml(rivalObj.id.toUpperCase())}</div>
              <div style="font-size:0.78rem;font-weight:900;color:#ffe84d;margin-top:2px;">Bilans: Lena ${h2h.lena} : ${h2h.rival}</div>
            </div>
          </div>
        </div>
        <div class="kl-fam-rivals">
          ${FAMILY_RIVALS.map((r) => `<button type="button" class="kl-fam-rbtn ${r.id === selected ? 'active' : ''}" data-pick-rival="${r.id}"><span style="font-size:1.45rem;transform:skewX(5deg);">${r.ico}</span><span style="transform:skewX(5deg);">${r.id}</span></button>`).join('')}
        </div>
      </div>
      <div class="kl-fam-foot">
        <button type="button" class="kl-fam-btn sc-btn-blue" id="kl-fam-cancel"><span>ANULUJ</span></button>
        <button type="button" class="kl-fam-btn sc-btn-yellow" id="kl-fam-go"><span>${brawlIcon('play', 22)} GOTOWA!</span></button>
      </div>`;

    overlay.querySelectorAll('[data-pick-rival]').forEach((b) => b.addEventListener('click', () => { hapticTap(); selected = setLastRivalName(b.dataset.pickRival); render(); }));
    overlay.querySelector('#kl-fam-go')?.addEventListener('click', () => { hapticTap(); close(); onStart?.(selected); });
    const cancel = () => { hapticTap(); close(); onCancel?.(); };
    overlay.querySelector('#kl-fam-cancel')?.addEventListener('click', cancel);
    overlay.querySelector('#kl-fam-back')?.addEventListener('click', cancel);
  }
  render();
}

export function buildFamilyCoopCardHtml(pet = loadPetState()) {
  ensureFamilyStyles();
  const goal = pet?.familyGoal || { score: 0, target: 400, claimed: false };
  const pct = Math.round(clamp((goal.score / Math.max(1, goal.target)) * 100, 0, 100, 0));
  const ready = !goal.claimed && goal.score >= goal.target;
  const rivalsHtml = Object.entries(pet?.familyRivals || {}).slice(0, 4)
    .map(([nm, r]) => `<span class="kl-pou-pill">${escapeHtml(nm)}: ${r.lena}:${r.rival}</span>`).join('');

  return `
    <div class="kl-coop-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong style="display:inline-flex;align-items:center;gap:6px;font-family:var(--sc-font,system-ui);font-size:0.94rem;color:#fff;text-shadow:0 2px 0 #090d1f;">${brawlIcon('friends', 20)} Wspólny Cel Rodziny</strong>
        <span style="font-family:var(--sc-font,system-ui);font-size:0.82rem;color:#fff05c;text-shadow:0 1.5px 0 #090d1f;">${goal.score} / ${goal.target} PKT</span>
      </div>
      <div class="kl-coop-bar"><div class="kl-coop-fill" style="width:${pct}%;"></div></div>
      ${rivalsHtml ? `<div class="kl-pou-row">${rivalsHtml}</div>` : ''}
      ${goal.claimed
        ? '<div style="font-family:var(--sc-font,system-ui);font-size:0.8rem;color:#d8ffe6;text-shadow:0 1.5px 0 #090d1f;">✓ NAGRODA RODZINNA ODEBRANA!</div>'
        : (ready
          ? `<button type="button" class="sc-btn-yellow" style="padding:8px 14px;font-size:0.86rem;cursor:pointer;" data-claim-famgoal="1">${brawlIcon('drop', 18)} ODBIERZ 3D DROP + 60 💎!</button>`
          : '<div style="font-size:0.75rem;font-weight:800;color:#fff3d6;">Każdy pojedynek Rodzinny dokłada punkty do wspólnego 3D Dropu!</div>')}
    </div>`;
}

export function bindFamilyCoopCard(container, { onClaimed } = {}) {
  if (!container) return;
  container.querySelectorAll('[data-claim-famgoal]').forEach((btn) => btn.addEventListener('click', () => {
    const res = claimFamilyGoalReward(); if (!res) return;
    hapticChest();
    openRewardRevealModal({
      title: 'NAGRODA RODZINNA ZDOBYTA!', icon: '🤝',
      lines: ['🌟 +1 Pełny 3D Gwiezdny Drop!', '💎 +60 Szmaragdów', '🏷️ Nowy Tytuł: „Bohaterka Rodziny”!'],
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.(res.pet)
    });
  }));
}

export function checkDailyReminderBanner() {
  try {
    const cfg = loadParentConfig(); if (!cfg.reminderEnabled) return false;
    const today = getTodayKey(); if (window.localStorage.getItem(REM_KEY) === today) return false;
    const pet = loadPetState(); if ((pet.daily?.roundsToday || 0) > 0) return false;
    const now = new Date();
    const [hh, mm] = String(cfg.reminderTime || '17:30').split(':').map(Number);
    const curMin = now.getHours() * 60 + now.getMinutes();
    if (curMin < (Number.isFinite(hh) ? hh : 17) * 60 + (Number.isFinite(mm) ? mm : 30)) return false;
    window.localStorage.setItem(REM_KEY, today);
    showFloatingBanner(`Pora na chwilkę zabawy dla oczu z ${pet.petName}!`, { icon: '⏰', durationMs: 4400 });
    return true;
  } catch { return false; }
}
