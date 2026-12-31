/**
 * Królestwo Leny v15.0 — Rytuał Powitania Dnia z Niespodzianką „?” (ściśle 1× dziennie!)
 * Zjednoczone z core/streak_hub.js — zero starych jabłuszek, kropelek i „Szmaragdów”!
 */

import { getTodayKey, daysBetweenKeys, loadPetState, loadUiState, saveUiState } from './storage.js';
import { isDailyMysteryClaimedToday, claimDailyMysteryBox } from './streak_hub.js';
import { buildPlayerCardHtml } from './playercard.js';
import { openRewardRevealModal } from './drops.js';
import { hapticPou, hapticChest } from './haptics.js';

export function shouldShowDailyWelcome() {
  const ui = loadUiState();
  const pet = loadPetState();
  if (isDailyMysteryClaimedToday(pet)) return false;
  return ui.lastWelcomeDate !== getTodayKey();
}

function ensureWelcomeStyles() {
  if (document.getElementById('kl-wel-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-wel-styles';
  s.textContent = `
    .kl-wel-bg { position:fixed; inset:0; z-index:10040; background:rgba(8,12,32,.92); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; }
    .kl-wel-card { width:min(96vw, 660px); max-height:92dvh; overflow-y:auto; background:linear-gradient(155deg,#273678,#141d42); border:3px solid #ffe047; border-radius:22px; padding:16px 20px; color:#fff; display:flex; flex-direction:row; align-items:center; gap:18px; box-shadow:0 8px 0 #0c1024, 0 24px 52px rgba(0,0,0,.65); box-sizing:border-box; }
    .kl-wel-left { flex:1 1 0%; min-width:220px; display:flex; flex-direction:column; gap:10px; }
    .kl-wel-right { flex:1 1 0%; min-width:220px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:9px; }
    .kl-wel-qbox { appearance:none; width:86px; height:86px; border-radius:20px; border:4px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#f59e0b 62%,#b45309); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:2.9rem; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 6px 0 #78350f, 0 0 24px rgba(255,232,77,.45); animation:bsBobDrop 1.4s ease-in-out infinite; }
    .kl-wel-qbox:active { transform:scale(0.92); }
    .kl-wel-note { width:100%; background:rgba(84,212,255,.16); border:2px solid #54d4ff; border-radius:12px; padding:7px 10px; font-size:0.78rem; font-weight:800; color:#d6f5ff; }
    .kl-wel-odds { display:flex; flex-wrap:wrap; justify-content:center; gap:5px 8px; font-size:0.68rem; font-weight:800; color:#fde68a; background:#111938; border:2px solid rgba(255,232,77,.35); border-radius:11px; padding:6px 9px; }
    .kl-wel-btn { appearance:none; border:2.5px solid #090d1f; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.9rem; padding:9px 20px; border-radius:12px; cursor:pointer; box-shadow:0 4px 0 #874104; }
    .kl-wel-btn:active { transform:translateY(2px); }
    @media (max-width: 540px) { .kl-wel-card { flex-direction:column; } }
  `;
  document.head.appendChild(s);
}

export function openDailyWelcomeModal({ onClaimed = null, onClose = null } = {}) {
  ensureWelcomeStyles();
  const today = getTodayKey();
  saveUiState({ lastWelcomeDate: today });

  const pet = loadPetState();
  if (isDailyMysteryClaimedToday(pet)) { onClose?.(); return; }

  const gap = pet.lastPlayedDate ? daysBetweenKeys(pet.lastPlayedDate, today) : 0;
  let freezeInfo = '';
  if ((gap === 2 || gap === 3) && pet.streakDays >= 2 && (pet.streakFreezes || 0) >= 1) {
    freezeInfo = `❄️ Twoja Tarcza Serii (×${pet.streakFreezes}) ochroni serię ${pet.streakDays} dni po pierwszej dzisiejszej rundzie!`;
  } else if (pet.streakSavedDate === today) {
    freezeInfo = `❄️ Tarcza Serii uratowała dziś Twoją serię ${pet.streakDays} dni!`;
  }

  const greeting = gap >= 2
    ? `Hej Lena! ${pet.petName} bardzo za Tobą tęsknił! 💛`
    : `Cześć Lena! Czas na codzienną niespodziankę! 🌟`;

  const overlay = document.createElement('div');
  overlay.className = 'kl-wel-bg';
  overlay.innerHTML = `
    <div class="kl-wel-card" role="dialog" aria-modal="true" aria-label="Powitanie dnia">
      <div class="kl-wel-left">
        <div style="font-family:var(--sc-font,system-ui);font-size:1.1rem;font-weight:800;color:#ffe680;">☀️ Dzień Dobry w Królestwie!</div>
        ${buildPlayerCardHtml(pet)}
        ${freezeInfo ? `<div class="kl-wel-note">${freezeInfo}</div>` : ''}
      </div>
      <div class="kl-wel-right">
        <div style="font-size:0.88rem;font-weight:800;color:#e6f0ff;">${greeting}</div>
        <button type="button" class="kl-wel-qbox" id="kl-wel-qbox" aria-label="Otwórz Niespodziankę Dnia">?</button>
        <div class="kl-wel-odds">
          <span>🪙 Monety</span><span>⚡ Moc</span><span>💎 Emeraldy</span><span>🌟 Drop</span><span>🃏 Pokémon (rzadkie!)</span>
        </div>
        <button type="button" class="kl-wel-btn" id="kl-wel-claim">🎁 OTWÓRZ NIESPODZIANKĘ!</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const openBox = () => {
    hapticPou();
    const res = claimDailyMysteryBox();
    overlay.remove();
    if (!res) { onClose?.(); return; }
    hapticChest();
    openRewardRevealModal({
      title: `NIESPODZIANKA DNIA: ${res.pick.label}`,
      icon: res.pick.ico,
      lines: res.lines,
      shardsAfter: res.shardsAfter,
      dropReady: res.dropReady,
      onClose: () => { onClaimed?.(res.pet); onClose?.(); }
    });
  };

  overlay.querySelector('#kl-wel-qbox')?.addEventListener('click', openBox);
  overlay.querySelector('#kl-wel-claim')?.addEventListener('click', openBox);
}
