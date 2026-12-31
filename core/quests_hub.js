/**
 * Królestwo Leny v18.2 — Pełnoekranowe MISJE 1:1 jak Brawl Stars 2026
 * Lewa: MEGAMISJA (tygodniowa -> natychmiastowy Chaos Drop!) | Środek: DZIENNE | Prawa: SEZONOWE
 * ZERO zbędnych popupów: XP i Punkty Mocy przesypują się prosto do górnych liczników!
 * 100% ostre ikony 2.5D HD i wektory Brawl Stars (brawlIcon).
 */

import { loadPetState, savePetState, getTotalTrophies, addChaosDrop } from './petstate.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { openChaosDropModal } from './chaos_drop.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { animateCountUp, flyCurrencyBurst, flyTokensToTarget } from './ui_juice.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ensureQuestBaselines(pet) {
  let dirty = false;
  if (!pet.quests.progress) { pet.quests.progress = {}; dirty = true; }
  const p = pet.quests.progress;
  const totT = getTotalTrophies(pet);
  if (p.megaWeek !== pet.quests.megaWeekKey) {
    p.megaWeek = pet.quests.megaWeekKey;
    p.megaStartRounds = pet.totalRounds || 0;
    dirty = true;
  }
  if (p.seasonKey !== pet.quests.seasonKey) {
    p.seasonKey = pet.quests.seasonKey;
    p.seasonStartRounds = pet.totalRounds || 0;
    p.seasonStartTrophies = totT;
    dirty = true;
  }
  if (dirty) return savePetState(pet, false);
  return pet;
}

function buildQuestsList(pet) {
  const p = pet.quests?.progress || {};
  const totT = getTotalTrophies(pet);
  const megaRounds = Math.max(0, (pet.totalRounds || 0) - (p.megaStartRounds || 0));
  const seaRounds = Math.max(0, (pet.totalRounds || 0) - (p.seasonStartRounds || 0));
  const seaTrp = Math.max(0, totT - (p.seasonStartTrophies || 0));
  const rerolled = new Set(pet.quests?.rerolledIds || []);

  const mega = {
    id: 'm_weekly_20', kind: 'mega', iconKey: 'chaos',
    title: 'UKOŃCZ 20 RUND W TYGODNIU',
    cur: megaRounds, target: 20, xp: 1200, pp: 120, chaos: true
  };

  const dailyPool = [
    { id: 'd_rounds_2', kind: 'daily', iconKey: 'play',   title: 'ZAGRAJ 2 RUNDY', cur: pet.daily?.roundsToday || 0, target: 2, xp: 200 },
    { id: 'd_wins_3',   kind: 'daily', iconKey: 'trophy', title: 'ZDOBĄDŹ 3 WYGRANE', cur: pet.daily?.winsToday || 0, target: 3, xp: 200 },
    rerolled.has('d_games_2')
      ? { id: 'd_stars_6', kind: 'daily', iconKey: 'star',   title: 'ZDOBĄDŹ 6 GWIAZDEK', cur: pet.daily?.starsEarnedToday || 0, target: 6, xp: 200 }
      : { id: 'd_games_2', kind: 'daily', iconKey: 'shield', title: 'ZAGRAJ W 2 RÓŻNE GRY', cur: pet.daily?.gamesPlayedToday?.length || 0, target: 2, xp: 200 }
  ];

  const seasonal = [
    { id: 's_rounds_12', kind: 'season', iconKey: 'flame',    title: 'UKOŃCZ 12 RUND W SEZONIE', cur: seaRounds, target: 12, xp: 400 },
    { id: 's_rounds_30', kind: 'season', iconKey: 'power',    title: 'UKOŃCZ 30 RUND W SEZONIE', cur: seaRounds, target: 30, xp: 500 },
    { id: 's_trp_100',   kind: 'season', iconKey: 'trophy',   title: 'ZDOBĄDŹ +100 PUCHARKÓW', cur: seaTrp, target: 100, xp: 450 },
    { id: 's_trp_300',   kind: 'season', iconKey: 'crown',    title: 'ZDOBĄDŹ +300 PUCHARKÓW', cur: seaTrp, target: 300, xp: 500 },
    { id: 's_days_5',    kind: 'season', iconKey: 'sun',      title: 'GRAJ 5 DNI W TYGODNIU', cur: pet.weeklyCalendar?.days?.length || 0, target: 5, xp: 500 },
    { id: 's_cards_5',   kind: 'season', iconKey: 'pokecard', title: 'ZBIERZ 5 KART POKÉMON', cur: Object.keys(pet.pokemonCards?.owned || {}).length, target: 5, xp: 400 }
  ];

  return { mega, daily: dailyPool, seasonal };
}

export function getUnclaimedQuestsCount(petRaw = loadPetState()) {
  const pet = ensureQuestBaselines(petRaw);
  const { mega, daily, seasonal } = buildQuestsList(pet);
  const claimed = new Set(pet.quests?.claimed || []);
  return [mega, ...daily, ...seasonal].filter((q) => q.cur >= q.target && !claimed.has(q.id)).length;
}

function claimQuest(questId) {
  const pet = ensureQuestBaselines(loadPetState());
  const { mega, daily, seasonal } = buildQuestsList(pet);
  const q = [mega, ...daily, ...seasonal].find((x) => x.id === questId);
  if (!q) return null;
  if (q.cur < q.target || (pet.quests.claimed || []).includes(q.id)) return null;

  pet.quests.claimed.push(q.id);
  pet.seasonPass.xp = (pet.seasonPass.xp || 0) + (q.xp || 0);
  if (q.pp) pet.powerPoints = (pet.powerPoints || 0) + q.pp;
  savePetState(pet, true);
  if (q.chaos) addChaosDrop('megamisja');
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { quest: q, chaosReady: Boolean(q.chaos), petAfter: loadPetState() };
}

function ensureQuestsStyles() {
  if (document.getElementById('kl-qh-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-qh-styles';
  s.textContent = `
    .qh-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 24% 30%, #4c1d95 0%, #2e1065 55%, #170933 100%); overflow:hidden; }
    .qh-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(10,14,38,.92); border-bottom:3px solid #090d1f; }
    .qh-navbtn { appearance:none; width:40px; height:36px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 3px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .qh-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.08rem; text-transform:uppercase; color:#fff; text-shadow:0 2px 0 #090d1f; display:inline-flex; align-items:center; gap:7px; }
    .qh-top-r { display:flex; align-items:center; gap:6px; }
    .qh-cur { display:inline-flex; align-items:center; gap:4px; padding:4px 9px; border-radius:9px; border:2px solid #090d1f; background:#141e44; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.76rem; color:#ffe84d; box-shadow:0 2.5px 0 #090d1f; font-variant-numeric:tabular-nums; }
    .qh-cur.pp { color:#f9a8d4; }
    .qh-reroll { appearance:none; display:inline-flex; align-items:center; gap:5px; border:2px solid #090d1f; border-radius:9px; padding:6px 11px; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.74rem; cursor:pointer; box-shadow:0 3px 0 #7c3b04; }
    .qh-reroll:disabled { opacity:.48; cursor:default; }
    .qh-body { flex:1 1 0%; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; display:flex; align-items:stretch; gap:14px; padding:12px max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); touch-action:pan-x; }
    .qh-mega { flex:0 0 215px; background:linear-gradient(180deg,#38bdf8,#0284c7); border:3.5px solid #090d1f; border-radius:16px; padding:12px; box-shadow:0 6px 0 #090d1f; display:flex; flex-direction:column; align-items:center; justify-content:space-between; text-align:center; gap:8px; }
    .qh-mega.ready { border-color:#ffe84d; box-shadow:0 0 0 2px #ffe84d, 0 6px 0 #090d1f; }
    .qh-mega.done { opacity:.68; filter:saturate(.7); }
    .qh-col { flex:0 0 auto; display:flex; flex-direction:column; gap:8px; min-width:250px; }
    .qh-col-hdr { display:inline-flex; align-items:center; gap:5px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.78rem; color:#fde047; padding:3px 9px; background:rgba(9,13,31,.65); border-radius:7px; align-self:flex-start; }
    .qh-grid { display:grid; grid-template-rows:repeat(3, 1fr); grid-auto-flow:column; grid-auto-columns:236px; gap:8px; flex:1; }
    .qh-card { background:linear-gradient(180deg,#38bdf8,#1d64e8); border:2.5px solid #090d1f; border-radius:12px; padding:8px 10px; box-shadow:0 4px 0 #090d1f; display:flex; align-items:center; gap:9px; color:#fff; }
    .qh-card.ready { border-color:#ffe84d; background:linear-gradient(180deg,#f59e0b,#c2410c); }
    .qh-card.done { opacity:.62; background:#1e293b; }
    .qh-ico { width:32px; height:32px; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
    .qh-info { flex:1; min-width:0; }
    .qh-ctitle { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; line-height:1.15; }
    .qh-bar { height:12px; border-radius:6px; background:#090d1f; border:1.5px solid #090d1f; overflow:hidden; margin-top:4px; position:relative; }
    .qh-fill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); }
    .qh-bartxt { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:0.58rem; font-weight:900; color:#fff; text-shadow:0 1px 0 #000; }
    .qh-claim { appearance:none; border:2px solid #090d1f; border-radius:8px; padding:5px 8px; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; cursor:pointer; flex-shrink:0; }
    @media (max-height: 430px) { .qh-mega { flex:0 0 190px; padding:9px; } .qh-grid { grid-auto-columns:220px; } }
  `;
  document.head.appendChild(s);
}

export function openQuestsHub({ onChanged = null, onClose = null } = {}) {
  ensureQuestsStyles();
  pauseAllThreeViewports();

  const initPet = ensureQuestBaselines(loadPetState());
  let displayedXp = initPet.seasonPass?.xp || 0;
  let displayedPp = initPet.powerPoints || 0;

  const overlay = document.createElement('div');
  overlay.className = 'qh-ov';
  document.body.appendChild(overlay);
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function renderCard(q, claimed) {
    const done = claimed.has(q.id);
    const ready = !done && q.cur >= q.target;
    const pct = Math.min(100, Math.round((Math.min(q.cur, q.target) / Math.max(1, q.target)) * 100));
    return `<div class="qh-card ${done ? 'done' : (ready ? 'ready' : '')}">
      <span class="qh-ico">${brawlIcon(q.iconKey, 28)}</span>
      <div class="qh-info">
        <div class="qh-ctitle">${escapeHtml(q.title)}</div>
        <div class="qh-bar"><div class="qh-fill" style="width:${pct}%;"></div><div class="qh-bartxt">${Math.min(q.cur, q.target)}/${q.target}</div></div>
      </div>
      ${done ? '<span style="color:#4ade80;font-weight:900;">✓</span>'
        : (ready ? `<button type="button" class="qh-claim" data-qclaim="${q.id}">ODBIERZ</button>`
          : `<span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.66rem;color:#ffe84d;flex-shrink:0;">+${q.xp} XP</span>`)}
    </div>`;
  }

  function render() {
    const prevScroll = overlay.querySelector('.qh-body')?.scrollLeft || 0;
    const pet = ensureQuestBaselines(loadPetState());
    const { mega, daily, seasonal } = buildQuestsList(pet);
    const claimed = new Set(pet.quests?.claimed || []);
    const mDone = claimed.has(mega.id);
    const mReady = !mDone && mega.cur >= mega.target;
    const mPct = Math.min(100, Math.round((Math.min(mega.cur, mega.target) / Math.max(1, mega.target)) * 100));
    const rerolls = pet.daily?.questRerollsLeft ?? 0;
    const curXp = pet.seasonPass?.xp || 0;
    const curPp = pet.powerPoints || 0;

    overlay.innerHTML = `
      <div class="qh-top">
        <button type="button" class="qh-navbtn" id="qh-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="qh-title">${brawlIcon('quests', 22)} MISJE</div>
        <div class="qh-top-r">
          <div class="qh-cur pp" id="qh-pp">${brawlIcon('power', 16)}<span id="qh-pp-num">${displayedPp}</span></div>
          <div class="qh-cur" id="qh-xp">${brawlIcon('ticket', 16)}<span id="qh-xp-num">${displayedXp}</span><span style="font-size:0.62rem;opacity:.85;">XP</span></div>
          <button type="button" class="qh-reroll" id="qh-reroll" ${rerolls <= 0 ? 'disabled' : ''}>↻ ODŚWIEŻ (${rerolls})</button>
        </div>
      </div>
      <div class="qh-body">
        <div class="qh-mega ${mDone ? 'done' : (mReady ? 'ready' : '')}">
          <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.8rem;background:#090d1f;padding:3px 10px;border-radius:999px;color:#34d399;display:inline-flex;align-items:center;gap:4px;">${brawlIcon('chaos', 14)}<span>MEGAMISJA</span></div>
          <div style="display:flex;align-items:center;justify-content:center;height:56px;">${brawlIcon('chaos', 52)}</div>
          <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.84rem;">${mega.title}</div>
          <div class="qh-bar" style="width:100%;height:15px;"><div class="qh-fill" style="width:${mPct}%;"></div><div class="qh-bartxt">${Math.min(mega.cur, mega.target)}/${mega.target}</div></div>
          <div style="display:flex;flex-direction:column;align-items:center;gap:2px;font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:#fef08a;">
            <div style="display:inline-flex;align-items:center;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:2px;">${brawlIcon('power', 14)}<span>+${mega.pp}</span></span>
              <span>&bull;</span>
              <span style="display:inline-flex;align-items:center;gap:2px;">${brawlIcon('ticket', 14)}<span>+${mega.xp} XP</span></span>
            </div>
            <div style="color:#6ee7b7;">+ CHAOS DROP!</div>
          </div>
          ${mDone ? '<span style="color:#4ade80;font-weight:900;">✓ ODEBRANO</span>'
            : (mReady ? `<button type="button" class="qh-claim" style="width:100%;padding:8px;" data-qclaim="${mega.id}">ODBIERZ NAGRODĘ!</button>` : '')}
        </div>
        <div class="qh-col">
          <div class="qh-col-hdr">${brawlIcon('sun', 15)}<span>DZIENNE MISJE</span></div>
          <div style="display:flex;flex-direction:column;gap:8px;">${daily.map((q) => renderCard(q, claimed)).join('')}</div>
        </div>
        <div class="qh-col">
          <div class="qh-col-hdr">${brawlIcon('ticket', 15)}<span>MISJE SEZONOWE</span></div>
          <div class="qh-grid">${seasonal.map((q) => renderCard(q, claimed)).join('')}</div>
        </div>
      </div>`;

    const bodyEl = overlay.querySelector('.qh-body');
    if (bodyEl && prevScroll > 0) bodyEl.scrollLeft = prevScroll;

    const xpNumEl = overlay.querySelector('#qh-xp-num');
    const ppNumEl = overlay.querySelector('#qh-pp-num');
    if (curXp !== displayedXp) { animateCountUp(xpNumEl, displayedXp, curXp); displayedXp = curXp; }
    if (curPp !== displayedPp) { animateCountUp(ppNumEl, displayedPp, curPp); displayedPp = curPp; }

    overlay.querySelector('#qh-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#qh-reroll')?.addEventListener('click', () => {
      const p = loadPetState();
      if ((p.daily?.questRerollsLeft || 0) <= 0) return;
      p.daily.questRerollsLeft -= 1;
      if (!p.quests.rerolledIds.includes('d_games_2')) p.quests.rerolledIds.push('d_games_2');
      savePetState(p, true); hapticTap(); render();
    });

    overlay.querySelectorAll('[data-qclaim]').forEach((b) => b.addEventListener('click', () => {
      const rect = b.getBoundingClientRect();
      const originStub = { getBoundingClientRect: () => rect };
      const res = claimQuest(b.dataset.qclaim);
      if (!res) return;

      hapticChest();
      onChanged?.();
      render();

      const xpTarget = overlay.querySelector('#qh-xp');
      const ppTarget = overlay.querySelector('#qh-pp');

      if (res.chaosReady) {
        flyCurrencyBurst({ fromEl: originStub, toEl: ppTarget, kind: 'power', count: 8 });
        const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(); } });
        if (!opened) render();
        return;
      }

      // Misja dzienna / sezonowa: ZERO popupu! Przesypanie XP prosto do licznika Karnetu u góry!
      flyTokensToTarget({ fromEl: originStub, toEl: xpTarget, icon: '🎟️', count: 7 });
    }));
  }

  render();
}