/**
 * Królestwo Leny v18.2 — Seria Dni + Niespodzianka Dnia „?” (ściśle 1× dziennie!)
 * - Przy Monetach / Mocy / Emeraldach: ZERO popupu! Rój ikon leci prosto do liczników u góry!
 * - Paczka, Gwiezdny Drop i Chaos Drop otwierają się NATYCHMIAST 1 kliknięciem!
 */

import { getTodayKey, loadUiState, saveUiState } from './storage.js';
import {
  loadPetState, savePetState, addDropShards, addChaosDrop, addPokemonPack, DROP_SHARDS_NEEDED
} from './petstate.js';
import { rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { openChaosDropModal } from './chaos_drop.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { loadCleanUiSprite } from './ui_sprites.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticPou } from './haptics.js';
import { openRewardRevealModal, openStarDropModal, fmtEmeralds } from './drops.js';
import { flyCurrencyBurst, animateCountUp } from './ui_juice.js';

export const DAILY_MYSTERY_ODDS = Object.freeze([
  { id: 'coins_25',    weight: 42,   ico: '🪙', label: '+25 Monet',          col: '#fbbf24', coins: 25 },
  { id: 'pp_15',       weight: 30,   ico: '⚡', label: '+15 Punktów Mocy',   col: '#c084fc', pp: 15 },
  { id: 'emeralds_3',  weight: 14,   ico: '💎', label: '+3 Emeraldy',        col: '#34d399', emeralds: 3 },
  { id: 'shards_2',    weight: 8,    ico: '⭐', label: '+2 Odłamki Dropu',   col: '#fde047', shards: 2 },
  { id: 'star_drop',   weight: 4.5,  ico: '🌟', label: 'GWIEZDNY DROP!',     col: '#ff6ad5', drop: true },
  { id: 'poke_card',   weight: 1.3,  ico: '🃏', label: 'KARTA POKÉMON!',     col: '#38bdf8', pokeCard: true },
  { id: 'chaos_drop',  weight: 0.2,  ico: '☄️', label: 'ULTRA: CHAOS DROP!', col: '#10b981', chaos: true }
]);

export const STREAK_MILESTONES = Object.freeze([
  { days: 3,  svg: 'coin',        label: '+60 Monet',       coins: 60 },
  { days: 7,  sp:  'starrDrop',   label: 'Gwiezdny Drop',   drop: true },
  { days: 14, sp:  'packBooster', label: 'Paczka Pokémon',  pack: 1 },
  { days: 30, sp:  'chaosDrop',   label: 'Chaos Drop',      chaos: true }
]);

const RAW_SP_PATHS = Object.freeze({
  chaosDrop: './assets/ui/chaos_drop.png',
  packBooster: './assets/ui/pack_booster.png',
  starrDrop: './assets/ui/starr_drop.png'
});

export function isDailyMysteryClaimedToday(pet = loadPetState()) {
  const today = getTodayKey();
  return Boolean(pet?.daily?.welcomeClaimedDate === today);
}

export function claimDailyMysteryBox() {
  const today = getTodayKey();
  const pet = loadPetState();
  if (pet?.daily?.welcomeClaimedDate === today) return null;

  const prev = { coins: pet.coins || 0, pp: pet.powerPoints || 0, emeralds: pet.emeralds || 0 };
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
    lines.unshift('GWIEZDNY DROP!');
  }
  if (pick.chaos) {
    addChaosDrop('daily_mystery');
    lines.unshift('CHAOS DROP!');
  }
  if (pick.pokeCard) {
    const pulled = grantRolledPokemonCard(rollOnePokemonCard('common'));
    if (pulled) {
      if (pulled.jackpot) lines.unshift('👑 Pełny Klaser 120/120 → +250🪙 +120⚡!');
      else if (pulled.isNew) lines.unshift(`NOWA KARTA POKÉMON: ${pulled.card.name}!`);
      else lines.unshift(`${pulled.card.name} → +${pulled.dupCoins || 0}🪙 +${pulled.dupPp || 0}⚡`);
    }
  }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return {
    pick, lines, prev,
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

  const prev = { coins: pet.coins || 0, pp: pet.powerPoints || 0, emeralds: pet.emeralds || 0 };
  pet.badges.push(key);
  const lines = [];
  if (m.coins) { pet.coins = (pet.coins || 0) + m.coins; lines.push(`🪙 +${m.coins} Monet`); }
  savePetState(pet, true);
  if (m.drop) addDropShards(DROP_SHARDS_NEEDED, { level: 7, stars: 3 });
  if (m.pack) addPokemonPack(m.pack);
  if (m.chaos) addChaosDrop(`streak_${m.days}`);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { milestone: m, lines, prev, pet: loadPetState() };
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
  const old = document.getElementById('kl-st-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-st-styles';
  s.textContent = `
    .st-ov { position:fixed; inset:0; z-index:10042; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 25%, #b45309 0%, #7c2d12 50%, #1c0f08 100%); overflow:hidden; }
    .st-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(15,10,10,.88); border-bottom:3px solid #090d1f; }
    .st-navbtn { appearance:none; width:38px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .st-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.98rem; color:#ffe84d; text-shadow:0 2px 0 #090d1f; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; }
    .st-currow { display:flex; align-items:center; gap:5px; }
    .st-pill { display:inline-flex; align-items:center; gap:4px; height:28px; padding:0 8px; border-radius:8px; border:2px solid #090d1f; background:#101736; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.74rem; color:#ffe866; }
    .st-pill.pp { color:#f5a3d4; } .st-pill.em { color:#6ee7b7; }
    .st-body { flex:1 1 0%; display:grid; grid-template-columns:minmax(220px, 0.9fr) minmax(260px, 1.3fr); align-items:center; gap:16px; padding:12px max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left)); overflow-y:auto; }
    .st-mystery { background:rgba(12,15,34,.82); border:3px solid #ffe84d; border-radius:18px; padding:14px; display:flex; flex-direction:column; align-items:center; text-align:center; gap:8px; box-shadow:0 6px 0 #090d1f; }
    .st-qbox { appearance:none; width:96px; height:96px; border-radius:20px; border:4px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#f59e0b 60%,#b45309); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:3.2rem; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 6px 0 #78350f, 0 0 28px rgba(255,232,77,.48); animation:bsBobDrop 1.4s ease-in-out infinite; }
    .st-qbox.done { animation:none; background:#1e293b; color:#4ade80; border-color:#334155; box-shadow:0 4px 0 #090d1f; cursor:default; font-size:2.4rem; }
    .st-qbox:active:not(.done) { transform:scale(0.92); }
    .st-right { display:flex; flex-direction:column; gap:10px; }
    .st-grid { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; }
    .st-ms { background:rgba(12,15,34,.82); border:2.5px solid #090d1f; border-radius:13px; padding:9px 6px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:5px; box-shadow:0 4px 0 #090d1f; min-height:126px; transition:opacity .28s ease; }
    .st-ms.ready { border-color:#ffe84d; background:linear-gradient(180deg,#92400e,#451a03); }
    .st-ms.done { opacity:.62; border-color:#15803d; }
    .st-ms-ico { height:46px; display:flex; align-items:center; justify-content:center; }
    .st-ms-ico img { height:46px; width:auto; max-width:58px; object-fit:contain; filter:drop-shadow(0 3px 4px rgba(0,0,0,.45)); }
    .st-btn { appearance:none; border:2px solid #090d1f; border-radius:8px; padding:5px 8px; background:linear-gradient(180deg,#63f56e,#16a335); color:#052e16; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; cursor:pointer; width:100%; }
    .st-odds { background:rgba(12,15,34,.68); border:2px solid rgba(255,255,255,.14); border-radius:12px; padding:8px 10px; font-size:0.68rem; color:#fde68a; font-weight:800; display:flex; flex-wrap:wrap; gap:6px 10px; justify-content:center; align-items:center; }
    .st-odd-item { display:inline-flex; align-items:center; gap:3px; }
    .st-odd-item img { width:16px; height:16px; object-fit:contain; }
    @media (max-width: 620px) { .st-body { grid-template-columns:1fr; } .st-grid { grid-template-columns:repeat(2,1fr); } .st-title-lbl { display:none; } }
    @media (max-height: 400px) { .st-qbox { width:78px; height:78px; font-size:2.6rem; } .st-mystery { padding:10px; gap:6px; } .st-ms { min-height:112px; } }
  `;
  document.head.appendChild(s);
}

export function openStreakHub({ onChanged = null, onClose = null } = {}) {
  ensureStreakStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div');
  overlay.className = 'st-ov';
  document.body.appendChild(overlay);
  const spriteUrls = {};
  let closed = false;

  const hydrateSprites = () => {
    Object.keys(RAW_SP_PATHS).forEach((key) => {
      if (spriteUrls[key]) {
        overlay.querySelectorAll(`img[data-st-sp="${key}"]`).forEach((el) => { el.src = spriteUrls[key]; });
        return;
      }
      loadCleanUiSprite(key, 260).then((sp) => {
        if (closed || !sp?.url) return;
        spriteUrls[key] = sp.url;
        overlay.querySelectorAll(`img[data-st-sp="${key}"]`).forEach((el) => { el.src = sp.url; });
      });
    });
  };

  const finishClose = () => { closed = true; overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render() {
    const pet = loadPetState();
    const claimedToday = isDailyMysteryClaimedToday(pet);
    const days = pet.streakDays || 0;
    const badges = new Set(pet.badges || []);

    overlay.innerHTML = `
      <div class="st-top">
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="st-navbtn" id="st-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
          <div class="st-title">${brawlIcon('flame', 20)} <span class="st-title-lbl">SERIA:</span> ${days} ${days === 1 ? 'DZIEŃ' : 'DNI'} &bull; ❄️ ×${pet.streakFreezes || 0}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <div class="st-currow">
            <div class="st-pill pp" id="st-pill-pp">${brawlIcon('power', 14)} <span id="st-val-pp">${pet.powerPoints || 0}</span></div>
            <div class="st-pill" id="st-pill-coin">${brawlIcon('coin', 14)} <span id="st-val-coin">${pet.coins || 0}</span></div>
            <div class="st-pill em" id="st-pill-gem">${brawlIcon('gem', 14)} <span id="st-val-gem">${pet.emeralds || 0}</span></div>
          </div>
          <button type="button" class="st-navbtn" id="st-home" aria-label="Lobby">${brawlIcon('home', 19)}</button>
        </div>
      </div>
      <div class="st-body">
        <div class="st-mystery">
          <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.86rem;color:#ffe84d;">NIESPODZIANKA DNIA</div>
          <button type="button" class="st-qbox ${claimedToday ? 'done' : ''}" id="st-qbox" ${claimedToday ? 'disabled' : ''}>${claimedToday ? '✓' : '?'}</button>
          <div id="st-qsub" style="font-size:0.76rem;color:#fef3c7;font-weight:800;">
            ${claimedToday ? 'Odebrano dziś! Nowa niespodzianka jutro.' : 'Kliknij znak zapytania! (1× dziennie)'}
          </div>
          <div class="st-odds">
            <span class="st-odd-item">${brawlIcon('coin', 14)} 42%</span>
            <span class="st-odd-item">${brawlIcon('power', 14)} 30%</span>
            <span class="st-odd-item">${brawlIcon('gem', 14)} 14%</span>
            <span class="st-odd-item">${brawlIcon('star', 14)} 8%</span>
            <span class="st-odd-item"><img data-st-sp="starrDrop" src="${spriteUrls.starrDrop || RAW_SP_PATHS.starrDrop}" alt="" /> 4.5%</span>
            <span class="st-odd-item"><img data-st-sp="packBooster" src="${spriteUrls.packBooster || RAW_SP_PATHS.packBooster}" alt="" /> 1.3%</span>
            <span class="st-odd-item"><img data-st-sp="chaosDrop" src="${spriteUrls.chaosDrop || RAW_SP_PATHS.chaosDrop}" alt="" /> 0.2%</span>
          </div>
        </div>
        <div class="st-right">
          <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.82rem;color:#fde68a;display:inline-flex;align-items:center;gap:5px;">${brawlIcon('flame', 16)} NAGRODY ZA SERIĘ DNI:</div>
          <div class="st-grid">
            ${STREAK_MILESTONES.map((m) => {
              const done = badges.has(`streak_ms_${m.days}`);
              const ready = !done && days >= m.days;
              const icoHtml = m.sp
                ? `<img data-st-sp="${m.sp}" src="${spriteUrls[m.sp] || RAW_SP_PATHS[m.sp]}" alt="" />`
                : brawlIcon(m.svg, 38);
              return `<div class="st-ms ${done ? 'done' : (ready ? 'ready' : '')}">
                <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.7rem;color:#ffe84d;">${m.days} DNI</span>
                <span class="st-ms-ico">${icoHtml}</span>
                <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.65rem;line-height:1.1;">${m.label}</span>
                ${done ? '<span style="color:#4ade80;font-size:0.74rem;font-weight:800;">✓</span>'
                  : (ready ? `<button type="button" class="st-btn" data-st-claim="${m.days}">ODBIERZ</button>`
                    : `<span style="font-size:0.62rem;color:#cbd5e1;">${days}/${m.days}</span>`)}
              </div>`;
            }).join('')}
          </div>
          <div style="background:rgba(56,189,248,.16);border:2px solid #54d4ff;border-radius:12px;padding:8px 11px;font-size:0.74rem;color:#e0f2fe;font-weight:700;">
            ❄️ <strong>Tarcza Serii (×${pet.streakFreezes || 0}/3):</strong> Automatycznie chroni Twoją serię dni, jeśli kiedyś zrobisz 1–2 dni przerwy!
          </div>
        </div>
      </div>`;

    hydrateSprites();

    overlay.querySelector('#st-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#st-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#st-qbox')?.addEventListener('click', (e) => {
      const qbox = e.currentTarget;
      hapticPou();
      const res = claimDailyMysteryBox();
      if (!res) return;
      hapticChest(); onChanged?.();

      if (res.chaosReady) {
        const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(); } });
        if (opened) return;
      }
      if (res.pick.drop) {
        openStarDropModal({ onComplete: () => { onChanged?.(); render(); } });
        return;
      }

      // Waluty z „?”: ZERO popupu! Przesypanie prosto do górnych liczników!
      if (res.pick.coins || res.pick.pp || res.pick.emeralds) {
        qbox.classList.add('done'); qbox.disabled = true; qbox.textContent = '✓';
        const sub = overlay.querySelector('#st-qsub');
        if (sub) sub.textContent = `Dziś odebrano: ${res.pick.label}!`;
        const kind = res.pick.emeralds ? 'gem' : (res.pick.coins ? 'coin' : 'power');
        const toEl = overlay.querySelector(res.pick.emeralds ? '#st-pill-gem' : (res.pick.coins ? '#st-pill-coin' : '#st-pill-pp'));
        const numEl = overlay.querySelector(res.pick.emeralds ? '#st-val-gem' : (res.pick.coins ? '#st-val-coin' : '#st-val-pp'));
        const prevVal = res.pick.emeralds ? res.prev.emeralds : (res.pick.coins ? res.prev.coins : res.prev.pp);
        const nextVal = res.pick.emeralds ? res.pet.emeralds : (res.pick.coins ? res.pet.coins : res.pet.powerPoints);
        flyCurrencyBurst({ fromEl: qbox, toEl, kind, count: 9, onArrived: () => animateCountUp(numEl, prevVal, nextVal) });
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

      if (m.chaos) {
        const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(); } });
        if (opened) return;
      }
      if (m.pack) {
        const opened = openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } });
        if (opened) return;
      }
      if (m.drop) {
        openStarDropModal({ onComplete: () => { onChanged?.(); render(); } });
        return;
      }

      // Waluty: ZERO popupu! Przesypanie do licznika i wygaszenie kafelka!
      const cardEl = b.closest('.st-ms');
      cardEl?.classList.remove('ready');
      cardEl?.classList.add('done');
      b.outerHTML = '<span style="color:#4ade80;font-size:0.74rem;font-weight:800;">✓</span>';
      flyCurrencyBurst({
        fromEl: cardEl || b,
        toEl: overlay.querySelector('#st-pill-coin'),
        kind: 'coin', count: 9,
        onArrived: () => animateCountUp(overlay.querySelector('#st-val-coin'), res.prev.coins, res.pet.coins)
      });
    }));
  }

  render();
}