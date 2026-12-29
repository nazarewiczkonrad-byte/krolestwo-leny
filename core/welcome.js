/**
 * Królestwo Leny v9.0 — Rytuał Powitania Dnia (Welcome Back Ritual — jak w Animal Crossing!)
 * Krok 4 | Raz dziennie przy wejściu: Karta Bohaterki, status serii / Tarczy Serii i prezent dnia 💧+💎!
 */

import {
  getTodayKey, daysBetweenKeys, loadPetState, savePetState,
  loadUiState, saveUiState, DROP_SHARDS_NEEDED
} from './storage.js';
import { buildPlayerCardHtml } from './playercard.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { flyTokensToTarget, showFloatingBanner } from './ui_juice.js';

export function shouldShowDailyWelcome() {
  const ui = loadUiState();
  return ui.lastWelcomeDate !== getTodayKey();
}

function ensureWelcomeStyles() {
  if (document.getElementById('kl-wel-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-wel-styles';
  s.textContent = `
    .kl-wel-bg { position:fixed; inset:0; z-index:10040; background:rgba(8,12,32,.92); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; }
    .kl-wel-card { width:min(96vw, 660px); max-height:92dvh; overflow-y:auto; background:linear-gradient(155deg,#273678,#141d42); border:3px solid #ffe047; border-radius:24px; padding:16px 20px; color:#fff; display:flex; flex-direction:row; align-items:center; gap:18px; box-shadow:0 8px 0 #0c1024, 0 24px 52px rgba(0,0,0,.65); box-sizing:border-box; }
    .kl-wel-left { flex:1 1 0%; min-width:220px; display:flex; flex-direction:column; gap:10px; }
    .kl-wel-right { flex:1 1 0%; min-width:220px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:9px; }
    .kl-wel-gift { width:100%; background:#111938; border:2px solid #5ef09b; border-radius:14px; padding:9px 10px; font-size:0.84rem; font-weight:900; color:#d4ffe6; line-height:1.45; }
    .kl-wel-note { width:100%; background:rgba(84,212,255,.16); border:2px solid #54d4ff; border-radius:12px; padding:7px 10px; font-size:0.78rem; font-weight:800; color:#d6f5ff; }
    .kl-wel-btn { appearance:none; border:3px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-weight:900; font-size:0.96rem; padding:10px 22px; border-radius:14px; cursor:pointer; box-shadow:0 5px 0 #874104; transform:skewX(-6deg); }
    .kl-wel-btn:active { transform:skewX(-6deg) translateY(3px); box-shadow:0 2px 0 #874104; }
    @media (max-width: 540px) { .kl-wel-card { flex-direction:column; } }
  `;
  document.head.appendChild(s);
}

export function openDailyWelcomeModal({ onClaimed = null, onClose = null } = {}) {
  ensureWelcomeStyles();
  const today = getTodayKey();
  saveUiState({ lastWelcomeDate: today });

  const pet = loadPetState();
  const gap = pet.lastPlayedDate ? daysBetweenKeys(pet.lastPlayedDate, today) : 0;
  let freezeInfo = '';
  if ((gap === 2 || gap === 3) && pet.streakDays >= 2 && (pet.streakFreezes || 0) >= 1) {
    freezeInfo = `❄️ Twoja Tarcza Serii (×${pet.streakFreezes}) ochroni serię ${pet.streakDays} dni po pierwszej dzisiejszej rundzie!`;
  } else if (pet.streakSavedDate === today) {
    freezeInfo = `❄️ Tarcza Serii uratowała dziś Twoją serię ${pet.streakDays} dni!`;
  } else if ((pet.dropShards || 0) >= DROP_SHARDS_NEEDED - 1) {
    freezeInfo = `⭐ Brakuje Ci tylko 1 Odłamka do pełnego 3D Gwiezdnego Dropu!`;
  }

  const greeting = gap >= 2
    ? `Hej Lena! ${pet.petName} bardzo za Tobą tęsknił! 💛`
    : `Cześć Lena! ${pet.petName} już czeka na nowe przygody! 🌟`;

  const overlay = document.createElement('div');
  overlay.className = 'kl-wel-bg';
  overlay.innerHTML = `
    <div class="kl-wel-card" role="dialog" aria-modal="true" aria-label="Powitanie dnia">
      <div class="kl-wel-left">
        <div style="font-size:1.12rem;font-weight:900;color:#ffe680;">☀️ Dzień Dobry w Królestwie!</div>
        ${buildPlayerCardHtml(pet)}
        ${freezeInfo ? `<div class="kl-wel-note">${freezeInfo}</div>` : ''}
      </div>
      <div class="kl-wel-right">
        <div style="font-size:2.6rem;line-height:1;">🎁</div>
        <div style="font-size:0.9rem;font-weight:900;color:#e6f0ff;">${greeting}</div>
        <div class="kl-wel-gift">
          Prezent na dobry start dnia:<br/>
          💧 +1 Kropelka Światła &bull; 💎 +5 Szmaragdów<br/>
          🍏 Darmowe Jabłuszko czeka w Kuchni!
        </div>
        <button type="button" class="kl-wel-btn" id="kl-wel-claim">🎁 ODBIERZ I GRAMY!</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('#kl-wel-claim')?.addEventListener('click', (e) => {
    const p = loadPetState();
    p.emeralds += 5;
    p.gardenPlant.waterDrops = Math.min(30, (p.gardenPlant.waterDrops || 0) + 1);
    savePetState(p, true);
    if (isCloudConfigured()) syncPetState().catch(() => {});
    hapticChest();
    flyTokensToTarget({ fromEl: e.currentTarget, toEl: document.getElementById('bs-emeralds'), icon: '💎', count: 5 });
    showFloatingBanner('Odebrano powitalny prezent dnia: 💧 +1 i 💎 +5!', { icon: '🎁' });
    overlay.remove();
    onClaimed?.(p);
    onClose?.();
  });
}
