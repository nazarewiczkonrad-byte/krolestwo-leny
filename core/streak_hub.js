/**
 * Królestwo Leny v17.1 — 🔥 SERIA DNI + NIESPODZIANKA DNIA „?” (ściśle 1× dziennie!)
 * Bezpośrednie otwieranie Dropu, Chaos Dropu i Paczki Pokémon + poprawna odmiana Emeraldów!
 * Zapis w pet.daily.welcomeClaimedDate (reset o północy) + kamienie milowe serii w pet.badges.
 */

import { getTodayKey, loadUiState, saveUiState } from './storage.js';
import {
  loadPetState, savePetState, addDropShards, addChaosDrop, addPokemonPack, DROP_SHARDS_NEEDED
} from './petstate.js';
import { rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { openChaosDropModal } from './chaos_drop.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticPou } from './haptics.js';
import { openRewardRevealModal, openStarDropModal, fmtEmeralds } from './drops.js';

// Szanse Niespodzianki Dnia „?” (im lepsza, tym znacznie rzadsza!)
export const DAILY_MYSTERY_ODDS = Object.freeze([
  { id: 'coins_25',    weight: 42,   ico: '🪙', label: '+25 Monet',            col: '#fbbf24', coins: 25 },
  { id: 'pp_15',       weight: 30,   ico: '⚡', label: '+15 Punktów Mocy',     col: '#c084fc', pp: 15 },
  { id: 'emeralds_3',  weight: 14,   ico: '💎', label: '+3 Emeraldy',          col: '#34d399', emeralds: 3 },
  { id: 'shards_2',    weight: 8,    ico: '⭐', label: '+2 Odłamki Dropu',     col: '#fde047', shards: 2 },
  { id: 'star_drop',   weight: 4.5,  ico: '🌟', label: 'GWIEZDNY DROP!',       col: '#ff6ad5', drop: true },
  { id: 'poke_card',   weight: 1.3,  ico: '🃏', label: 'KARTA POKÉMON!',       col: '#38bdf8', pokeCard: true },
  { id: 'chaos_drop',  weight: 0.2,  ico: '☄️', label: 'ULTRA: CHAOS DROP!',   col: '#10b981', chaos: true }
]);

// Ciąg nagród za utrzymaną serię dni (odbierane jednorazowo!)
export const STREAK_MILESTONES = Object.freeze([
  { days: 3,  ico: '🪙', label: '+60 Monet',         coins: 60, pp: 20 },
  { days: 7,  ico: '🌟', label: 'Gwiezdny Drop',     drop: true, coins: 100 },
  { days: 14, ico: '🃏', label: 'Paczka Pokémon',    pack: 1, emeralds: 15 },
  { days: 30, ico: '☄️', label: 'Chaos Drop + 25💎', chaos: true, emeralds: 25, coins: 250 }
]);

export function isDailyMysteryClaimedToday(pet = loadPetState()) {
  const today = getTodayKey();
  return Boolean(pet?.daily?.welcomeClaimedDate === today);
}

export function claimDailyMysteryBox() {
  const today = getTodayKey();
  const pet = loadPetState();
  if (pet?.daily?.welcomeClaimedDate === today) return null;

  const pick = rollWeighted(DAILY_MYSTERY_ODDS);
  pet.daily.welcomeClaimedDate = today;
  saveUiState({ lastWelcomeDate: today });

  const lines = [];
  if (pick.coins) { pet.coins = (pet.coins || 0) + pick.coins; lines.push(`🪙 +${pick.coins} Monet`); }
  if (pick.pp) { pet.powerPoints = (pet.powerPoints || 0) + pick.pp; lines.push(`⚡ +${pick.pp} Punktów Mocy`); }
  if (pick.emeralds) { pet.emeralds = (pet.emeralds || 0) + pick.emeralds; lines.push(`💎 +${pick.emeralds} ${fmtEmeralds(pick.emeralds)}`); }
  savePetState(pet, true);

  let sh = { shardsAfter: pet.dropShards, dropsForged: 0 };
  if (pick.shards) {
    sh = addDropShards(pick.shards, { level: 5, stars: 2 });
    lines.push(`⭐ +${pick.shards} Odłamki Dropu`);
  }
  if (pick.drop) {
    sh = addDropShards(DROP_SHARDS_NEEDED, { level: 6, stars: 3 });
    lines.unshift('🌟 +1 GWIEZDNY DROP!');
  }
  if (pick.chaos) {
    addChaosDrop('daily_mystery');
    lines.unshift('☄️ NIESAMOWITE: +1 CHAOS DROP!');
  }
  if (pick.pokeCard) {
    const pulled = grantRolledPokemonCard(rollOnePokemonCard('common'));
    if (pulled) {
      if (pulled.jackpot) lines.unshift('👑 Pełny Klaser 120/120 → +250🪙 +120⚡!');
      else if (pulled.isNew) lines.unshift(`🃏 NOWA KARTA POKÉMON: ${pulled.card.name}!`);
      else lines.unshift(`🃏 ${pulled.card.name} → +${pulled.dupCoins || 0}🪙 +${pulled.dupPp || 0}⚡`);
    }
  }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return {
    pick, lines,
    shardsAfter: sh.shardsAfter,
    dropReady: sh.dropsForged > 0,
    chaosReady: Boolean(pick.chaos),
    pet: loadPetState()
  };
}

function claimStreakMilestone(daysTarget) {
  const m = STREAK_MILESTONES.find((x) => x.days === Number(daysTarget));
  if (!m) return null;
  const key = `streak_ms_${m.days}`;
  const pet = loadPetState();
  if ((pet.streakDays || 0) < m.days || (pet.badges || []).includes(key)) return null;

  pet.badges.push(key);
  const lines = [];
  if (m.coins) { pet.coins = (pet.coins || 0) + m.coins; lines.push(`🪙 +${m.coins} Monet`); }
  if (m.pp) { pet.powerPoints = (pet.powerPoints || 0) + m.pp; lines.push(`⚡ +${m.pp} Punktów Mocy`); }
  if (m.emeralds) { pet.emeralds = (pet.emeralds || 0) + m.emeralds; lines.push(`💎 +${m.emeralds} ${fmtEmeralds(m.emeralds)}`); }
  savePetState(pet, true);
  if (m.drop) { addDropShards(DROP_SHARDS_NEEDED, { level: 7, stars: 3 }); lines.unshift('🌟 +1 Gwiezdny Drop!'); }
  if (m.pack) { addPokemonPack(m.pack); lines.unshift(`📦 +${m.pack} ${m.pack === 1 ? 'Paczka Kart Pokémon!' : 'Paczki Kart Pokémon!'}`); }
  if (m.chaos) { addChaosDrop(`streak_${m.days}`); lines.unshift('☄️ +1 CHAOS DROP!'); }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { milestone: m, lines };
}

export function getUnclaimedStreakCount(pet = loadPetState()) {
  const badges = new Set(pet?.badges || []);
  const days = pet?.streakDays || 0;
  let cnt = isDailyMysteryClaimedToday(pet) ? 0 : 1;
  for (const m of STREAK_MILESTONES) {
    if (days >= m.days && !badges.has(`streak_ms_${m.days}`)) cnt += 1;
  }
  return cnt;
}

function ensureStreakStyles() {
  if (document.getElementById('kl-st-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-st-styles';
  s.textContent = `
    .st-ov { position:fixed; inset:0; z-index:10042; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 25%, #b45309 0%, #7c2d12 50%, #1c0f08 100%); overflow:hidden; }
    .st-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(15,10,10,.88); border-bottom:3px solid #090d1f; }
    .st-navbtn { appearance:none; width:38px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .st-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.06rem; color:#ffe84d; text-shadow:0 2px 0 #090d1f; }
    .st-body { flex:1 1 0%; display:grid; grid-template-columns:minmax(220px, 0.9fr) minmax(260px, 1.3fr); align-items:center; gap:16px; padding:12px max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left)); overflow-y:auto; }
    .st-mystery { background:rgba(12,15,34,.82); border:3px solid #ffe84d; border-radius:18px; padding:14px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:8px; box-shadow:0 6px 0 #090d1f; }
    .st-qbox { appearance:none; width:96px; height:96px; border-radius:20px; border:4px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#f59e0b 60%,#b45309); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:3.2rem; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 6px 0 #78350f, 0 0 28px rgba(255,232,77,.48); animation:bsBobDrop 1.4s ease-in-out infinite; }
    .st-qbox.done { animation:none; background:#1e293b; color:#4ade80; border-color:#334155; box-shadow:0 4px 0 #090d1f; cursor:default; font-size:2.4rem; }
    .st-qbox:active:not(.done) { transform:scale(0.92); }
    .st-right { display:flex; flex-direction:column; gap:10px; }
    .st-grid { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; }
    .st-ms { background:rgba(12,15,34,.82); border:2.5px solid #090d1f; border-radius:13px; padding:9px 6px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:4px; box-shadow:0 4px 0 #090d1f; }
    .st-ms.ready { border-color:#ffe84d; background:linear-gradient(180deg,#92400e,#451a03); }
    .st-ms.done { opacity:.62; border-color:#15803d; }
    .st-btn { appearance:none; border:2px solid #090d1f; border-radius:8px; padding:4px 8px; background:linear-gradient(180deg,#63f56e,#16a335); color:#052e16; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; cursor:pointer; width:100%; }
    .st-odds { background:rgba(12,15,34,.68); border:2px solid rgba(255,255,255,.14); border-radius:12px; padding:8px 10px; font-size:0.68rem; color:#fde68a; font-weight:700; display:flex; flex-wrap:wrap; gap:6px 10px; justify-content:center; }
    @media (max-width: 620px) { .st-body { grid-template-columns:1fr; } .st-grid { grid-template-columns:repeat(2,1fr); } }
    @media (max-height: 400px) { .st-qbox { width:78px; height:78px; font-size:2.6rem; } .st-mystery { padding:10px; gap:6px; } }
  `;
  document.head.appendChild(s);
}

export function openStreakHub({ onChanged = null, onClose = null } = {}) {
  ensureStreakStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div');
  overlay.className = 'st-ov';
  document.body.appendChild(overlay);
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render() {
    const pet = loadPetState();
    const claimedToday = isDailyMysteryClaimedToday(pet);
    const days = pet.streakDays || 0;
    const badges = new Set(pet.badges || []);

    overlay.innerHTML = `
      <div class="st-top">
        <button type="button" class="st-navbtn" id="st-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="st-title">🔥 SERIA: ${days} ${days === 1 ? 'DZIEŃ' : 'DNI'} &bull; ❄️ ×${pet.streakFreezes || 0}</div>
        <button type="button" class="st-navbtn" id="st-home" aria-label="Lobby">${brawlIcon('home', 19)}</button>
      </div>
      <div class="st-body">
        <div class="st-mystery">
          <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.86rem;color:#ffe84d;">🎁 NIESPODZIANKA DNIA</div>
          <button type="button" class="st-qbox ${claimedToday ? 'done' : ''}" id="st-qbox" ${claimedToday ? 'disabled' : ''}>${claimedToday ? '✓' : '?'}</button>
          <div style="font-size:0.76rem;color:#fef3c7;font-weight:800;">
            ${claimedToday ? 'Odebrano dziś! Nowa niespodzianka jutro.' : 'Kliknij znak zapytania! (1× dziennie)'}
          </div>
          <div class="st-odds">
            <span>🪙 42%</span><span>⚡ 30%</span><span>💎 14%</span><span>⭐ 8%</span><span>🌟 4.5%</span><span>🃏 1.3%</span><span>☄️ 0.2%</span>
          </div>
        </div>
        <div class="st-right">
          <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.82rem;color:#fde68a;">🔥 NAGRODY ZA SERIĘ DNI:</div>
          <div class="st-grid">
            ${STREAK_MILESTONES.map((m) => {
              const done = badges.has(`streak_ms_${m.days}`);
              const ready = !done && days >= m.days;
              return `<div class="st-ms ${done ? 'done' : (ready ? 'ready' : '')}">
                <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.7rem;color:#ffe84d;">${m.days} DNI</span>
                <span style="font-size:1.75rem;">${m.ico}</span>
                <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.64rem;line-height:1.1;">${m.label}</span>
                ${done ? '<span style="color:#4ade80;font-size:0.7rem;font-weight:800;">✓</span>'
                  : (ready ? `<button type="button" class="st-btn" data-st-claim="${m.days}">ODBIERZ</button>`
                    : `<span style="font-size:0.6rem;color:#cbd5e1;">${days}/${m.days}</span>`)}
              </div>`;
            }).join('')}
          </div>
          <div style="background:rgba(56,189,248,.16);border:2px solid #54d4ff;border-radius:12px;padding:8px 11px;font-size:0.74rem;color:#e0f2fe;font-weight:700;">
            ❄️ <strong>Tarcza Serii (×${pet.streakFreezes || 0}/3):</strong> Automatycznie chroni Twoją serię dni, jeśli kiedyś zrobisz 1–2 dni przerwy!
          </div>
        </div>
      </div>`;

    overlay.querySelector('#st-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#st-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#st-qbox')?.addEventListener('click', () => {
      hapticPou();
      const res = claimDailyMysteryBox();
      if (!res) return;
      hapticChest(); onChanged?.();

      // Bezpośrednie otwieranie Dropu / Chaos Dropu jak w Brawl Stars!
      if (res.chaosReady) {
        const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(); } });
        if (opened) return;
      }
      if (res.pick.drop) {
        openStarDropModal({ onComplete: () => { onChanged?.(); render(); } });
        return;
      }

      openRewardRevealModal({
        title: `NIESPODZIANKA: ${res.pick.label}`,
        icon: res.pick.ico, lines: res.lines,
        shardsAfter: res.pick.shards ? res.shardsAfter : null,
        dropReady: res.dropReady,
        onOpenDrop: () => openStarDropModal({ onComplete: () => { onChanged?.(); render(); } }),
        onClose: () => render()
      });
    });
    overlay.querySelectorAll('[data-st-claim]').forEach((b) => b.addEventListener('click', () => {
      const res = claimStreakMilestone(Number(b.dataset.stClaim));
      if (!res) return;
      hapticChest(); onChanged?.();
      const m = res.milestone;
      openRewardRevealModal({
        title: `SERIA ${m.days} DNI!`,
        icon: m.ico,
        lines: res.lines,
        dropReady: Boolean(m.drop),
        packReady: Boolean(m.pack),
        onOpenDrop: () => openStarDropModal({ onComplete: () => { onChanged?.(); render(); } }),
        onOpenPack: () => {
          const opened = openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } });
          if (!opened) render();
        },
        onClose: () => {
          if (m.chaos) {
            const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(); } });
            if (opened) return;
          }
          render();
        }
      });
    }));
  }

  render();
}