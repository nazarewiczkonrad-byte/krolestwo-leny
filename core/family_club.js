/**
 * Królestwo Leny v9.0 — Klub Rodzinny (Mama/Tata/Babcia/Brat VS Lena + Kooperacja + Cicha Przypominajka)
 * Krok 9 | Ekran starcia VS + Wspólny Cel Tygodnia (400 pkt -> 3D Drop + Tytuł) | Zero zmian SQL
 */

import {
  clamp, getTodayKey, loadParentConfig, loadPetState, savePetState,
  addDropShards, DROP_SHARDS_NEEDED
} from './storage.js';
import { buildPlayerCardHtml } from './playercard.js';
import { openRewardRevealModal } from './drops.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { showFloatingBanner } from './ui_juice.js';

export const FAMILY_RIVALS = Object.freeze([
  { id: 'Mama',    ico: '👩', col: '#ff7ac6' },
  { id: 'Tata',    ico: '👨', col: '#54d4ff' },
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
  if (document.getElementById('kl-fam-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-fam-styles';
  s.textContent = `
    .kl-fam-bg { position:fixed; inset:0; z-index:10045; background:rgba(8,12,32,.93); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; }
    .kl-fam-modal { width:min(96vw, 720px); max-height:92dvh; overflow-y:auto; background:linear-gradient(155deg,#332166,#141a42); border:3px solid #ffe047; border-radius:24px; padding:16px 18px; color:#fff; display:flex; flex-direction:column; gap:12px; box-shadow:0 8px 0 #0c1024, 0 24px 54px rgba(0,0,0,.65); box-sizing:border-box; }
    .kl-fam-vs { display:grid; grid-template-columns:1fr auto 1fr; gap:10px; align-items:center; }
    .kl-fam-vs-tag { font-size:1.45rem; font-weight:900; color:#ffe047; text-shadow:0 3px 0 #0e1224; padding:0 4px; }
    .kl-fam-rival-card { border-radius:16px; border:3px solid #54d4ff; background:linear-gradient(155deg,#1d356b,#111838); padding:10px 12px; display:flex; align-items:center; gap:10px; box-shadow:0 5px 0 #0d1226; }
    .kl-fam-rivals { display:grid; grid-template-columns:repeat(auto-fit,minmax(88px,1fr)); gap:7px; }
    .kl-fam-rbtn { appearance:none; border:2px solid #12172c; background:#141d42; color:#e6eeff; border-radius:12px; padding:7px 4px; display:flex; flex-direction:column; align-items:center; gap:2px; cursor:pointer; font-weight:900; font-size:0.76rem; }
    .kl-fam-rbtn.active { border-color:#ffe047; background:linear-gradient(160deg,#594114,#1a234f); color:#ffe680; box-shadow:0 0 12px rgba(255,224,71,.35); }
    .kl-fam-actions { display:flex; justify-content:center; gap:10px; flex-wrap:wrap; }
    .kl-fam-btn { appearance:none; border:2.5px solid #12172c; border-radius:13px; padding:10px 18px; font-weight:900; font-size:0.94rem; cursor:pointer; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 4px 0 #874104; }
    .kl-fam-btn.sec { background:linear-gradient(180deg,#3b519e,#22316b); color:#fff; box-shadow:0 4px 0 #0e1326; }
    .kl-coop-card { background:linear-gradient(145deg,#3b2369,#192554); border:2.5px solid #12172c; border-radius:16px; padding:11px 14px; display:flex; flex-direction:column; gap:7px; box-shadow:0 4px 0 #0d1226; }
    .kl-coop-bar { width:100%; height:10px; border-radius:999px; background:rgba(0,0,0,.38); border:1.5px solid #11162a; overflow:hidden; }
    .kl-coop-fill { height:100%; background:linear-gradient(90deg,#ff7ac6,#ffe047); transition:width .25s ease; }
    @media (max-width: 540px) { .kl-fam-vs { grid-template-columns:1fr; text-align:center; } .kl-fam-vs-tag { font-size:1.1rem; } }
  `;
  document.head.appendChild(s);
}

/**
 * Ekran wyboru przeciwnika przed pojedynkiem: Karta Leny VS Mama/Tata/Babcia/Dziadek/Brat/Siostra
 */
export function openFamilyDuelModal({ gameName = 'Pojedynek', gameIcon = '⚔️', onStart, onCancel } = {}) {
  ensureFamilyStyles();
  let selected = getLastRivalName();
  const overlay = document.createElement('div');
  overlay.className = 'kl-fam-bg';
  document.body.appendChild(overlay);
  const close = () => overlay.remove();

  function render() {
    const pet = loadPetState();
    const rivalObj = FAMILY_RIVALS.find((r) => r.id === selected) || FAMILY_RIVALS[0];
    const h2h = pet.familyRivals?.[selected] || { lena: 0, rival: 0 };

    overlay.innerHTML = `
      <div class="kl-fam-modal" role="dialog" aria-modal="true" aria-label="Pojedynek Rodzinny">
        <div style="text-align:center;">
          <strong style="font-size:1.12rem;color:#ffe680;">${gameIcon} Pojedynek Rodzinny: ${escapeHtml(gameName)}</strong>
          <div style="font-size:0.78rem;color:#d6e2ff;margin-top:2px;">Wybierz przeciwnika! Tura gościa nie wpływa na statystyki Leny.</div>
        </div>
        <div class="kl-fam-vs">
          ${buildPlayerCardHtml(pet, { compact: true })}
          <div class="kl-fam-vs-tag">VS</div>
          <div class="kl-fam-rival-card" style="border-color:${rivalObj.col};">
            <div style="width:42px;height:42px;border-radius:12px;background:#0e1329;border:2px solid ${rivalObj.col};display:flex;align-items:center;justify-content:center;font-size:1.65rem;flex-shrink:0;">${rivalObj.ico}</div>
            <div>
              <div style="font-size:0.96rem;font-weight:900;color:#fff;">${escapeHtml(rivalObj.id.toUpperCase())}</div>
              <div style="font-size:0.72rem;font-weight:800;color:#ffe680;">Bilans: Lena ${h2h.lena} : ${h2h.rival} ${escapeHtml(rivalObj.id)}</div>
            </div>
          </div>
        </div>
        <div class="kl-fam-rivals">
          ${FAMILY_RIVALS.map((r) => `<button type="button" class="kl-fam-rbtn ${r.id === selected ? 'active' : ''}" data-pick-rival="${r.id}"><span style="font-size:1.38rem;">${r.ico}</span><span>${r.id}</span></button>`).join('')}
        </div>
        <div class="kl-fam-actions">
          <button type="button" class="kl-fam-btn" id="kl-fam-go">⚔️ START! (Tura Leny 30s)</button>
          <button type="button" class="kl-fam-btn sec" id="kl-fam-cancel">Anuluj</button>
        </div>
      </div>`;

    overlay.querySelectorAll('[data-pick-rival]').forEach((b) => b.addEventListener('click', () => {
      hapticTap();
      selected = setLastRivalName(b.dataset.pickRival);
      render();
    }));
    overlay.querySelector('#kl-fam-go')?.addEventListener('click', () => {
      hapticTap();
      close();
      onStart?.(selected);
    });
    overlay.querySelector('#kl-fam-cancel')?.addEventListener('click', () => {
      hapticTap();
      close();
      onCancel?.();
    });
  }
  render();
}

export function buildFamilyCoopCardHtml(pet = loadPetState()) {
  ensureFamilyStyles();
  const goal = pet?.familyGoal || { score: 0, target: 400, claimed: false };
  const pct = Math.round(clamp((goal.score / Math.max(1, goal.target)) * 100, 0, 100, 0));
  const ready = !goal.claimed && goal.score >= goal.target;
  const rivalsHtml = Object.entries(pet?.familyRivals || {}).slice(0, 4)
    .map(([nm, r]) => `<span class="kl-pou-pill">⚔️ ${escapeHtml(nm)}: ${r.lena}:${r.rival}</span>`).join('');

  return `
    <div class="kl-coop-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong style="font-size:0.9rem;color:#ffe680;">🤝 Wspólny Cel Rodzinny (Kooperacja)</strong>
        <span style="font-size:0.78rem;font-weight:900;color:#ffd4f2;">${goal.score} / ${goal.target} pkt</span>
      </div>
      <div class="kl-coop-bar"><div class="kl-coop-fill" style="width:${pct}%;"></div></div>
      ${rivalsHtml ? `<div class="kl-pou-row">${rivalsHtml}</div>` : ''}
      ${goal.claimed
        ? '<div style="font-size:0.78rem;font-weight:900;color:#6ff2a6;">👑 Wspólna nagroda tygodnia odebrana!</div>'
        : (ready
          ? '<button type="button" class="kl-fam-btn" style="padding:7px 12px;font-size:0.84rem;" data-claim-famgoal="1">🎁 Odbierz Nagrodę Rodzinną! (🌟 3D Drop + 60 💎 + Tytuł)</button>'
          : '<div style="font-size:0.74rem;color:#c9d8f7;">Każdy pojedynek Rodzic vs Lena dokłada punkty do wspólnego celu!</div>')}
    </div>`;
}

export function bindFamilyCoopCard(container, { onClaimed } = {}) {
  if (!container) return;
  container.querySelectorAll('[data-claim-famgoal]').forEach((btn) => btn.addEventListener('click', () => {
    const res = claimFamilyGoalReward();
    if (!res) return;
    hapticChest();
    openRewardRevealModal({
      title: 'NAGRODA RODZINNA ZDOBYTA!', icon: '🤝',
      lines: ['🌟 +1 Pełny 3D Gwiezdny Drop!', '💎 +60 Szmaragdów', '🏷️ Nowy Tytuł: „Bohaterka Rodziny”!'],
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.(res.pet)
    });
  }));
}

/**
 * Cicha, bezdźwiękowa przypominajka dzienna wewnątrz aplikacji (max 1x dziennie po godzinie Rodzica).
 */
export function checkDailyReminderBanner() {
  try {
    const cfg = loadParentConfig();
    if (!cfg.reminderEnabled) return false;
    const today = getTodayKey();
    if (window.localStorage.getItem(REM_KEY) === today) return false;
    const pet = loadPetState();
    if ((pet.daily?.roundsToday || 0) > 0) return false;

    const now = new Date();
    const [hh, mm] = String(cfg.reminderTime || '17:30').split(':').map(Number);
    const curMin = now.getHours() * 60 + now.getMinutes();
    const targetMin = (Number.isFinite(hh) ? hh : 17) * 60 + (Number.isFinite(mm) ? mm : 30);
    if (curMin < targetMin) return false;

    window.localStorage.setItem(REM_KEY, today);
    showFloatingBanner(`Pora na chwilkę zabawy dla oczu z ${pet.petName}!`, { icon: '⏰', durationMs: 4400 });
    return true;
  } catch {
    return false;
  }
}
