/**
 * Królestwo Leny v17.1 — Pełnoekranowy Karnet Sezonowy 1..50 (1:1 jak Brawl Stars!)
 * Bezpośrednie otwieranie Dropu i Paczki Pokémon (1 lub 2 pod rząd) po odbiorze!
 */

import {
  loadPetState, savePetState, addDropShards, addChaosDrop, addPokemonPack, DROP_SHARDS_NEEDED
} from './petstate.js';
import {
  SEASON_MAX_TIER, SEASON_TAIL_STEP_XP, calcSeasonPassProgress, getSeasonCumulativeXp
} from './economy.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { openRewardRevealModal, openStarDropModal, fmtEmeralds } from './drops.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';

export const SEASON_STEP_XP = 100;

const SEASON_THEMES = Object.freeze({
  winter: {
    ico: '❄️', name: 'Sezon Zimowych Emeraldów', titleReward: 'Królowa Zimy', frameReward: 'frame_cosmic',
    bg: 'linear-gradient(180deg, #0b3a75 0%, #1668bd 45%, #092754 100%)',
    barBg: 'linear-gradient(135deg,#0f4c91,#0b2b59)', accent: '#7ae8ff', flakes: ['❄', '✦', '·', '✧'],
    cardBg: 'linear-gradient(180deg,#1c4e96,#0f2d63)', cardDone: 'rgba(15,45,99,0.72)'
  },
  spring: {
    ico: '🌸', name: 'Sezon Kwitnącej Sakury', titleReward: 'Czarodziejka Sakury', frameReward: 'frame_sakura',
    bg: 'linear-gradient(180deg, #701a75 0%, #be185d 48%, #4a044e 100%)',
    barBg: 'linear-gradient(135deg,#a21caf,#db2777)', accent: '#ff9ed0', flakes: ['🌸', '✦', '·', '✿'],
    cardBg: 'linear-gradient(180deg,#9d174d,#500724)', cardDone: 'rgba(80,7,36,0.72)'
  },
  summer: {
    ico: '☀️', name: 'Sezon Kosmicznego Lata', titleReward: 'Słoneczna Bohaterka', frameReward: 'frame_gold',
    bg: 'linear-gradient(180deg, #0369a1 0%, #0ea5e9 50%, #0c4a6e 100%)',
    barBg: 'linear-gradient(135deg,#0284c7,#ca8a04)', accent: '#ffe047', flakes: ['✦', '·', '✧', '★'],
    cardBg: 'linear-gradient(180deg,#0369a1,#0c3559)', cardDone: 'rgba(12,53,89,0.72)'
  },
  autumn: {
    ico: '🍂', name: 'Sezon Złotych Czarów', titleReward: 'Mistrzyni Czarów', frameReward: 'frame_emerald',
    bg: 'linear-gradient(180deg, #4c1d95 0%, #92400e 56%, #2e1065 100%)',
    barBg: 'linear-gradient(135deg,#6d28d9,#b45309)', accent: '#fbbf24', flakes: ['✦', '🍂', '·', '✧'],
    cardBg: 'linear-gradient(180deg,#6b21a8,#3b0764)', cardDone: 'rgba(59,7,100,0.72)'
  }
});

export const SEASON_TIERS = Object.freeze(Array.from({ length: SEASON_MAX_TIER }, (_, i) => {
  const lvl = i + 1;
  if (lvl === 50) return { lvl, ico: '☄️', label: 'CHAOS + 2×🃏', chaos: true, pack: 2, emeralds: 40, coins: 300, unlockTitle: true };
  if (lvl === 30) return { lvl, ico: '☄️', label: 'CHAOS + 🃏', chaos: true, pack: 1, emeralds: 20 };
  if (lvl === 40) return { lvl, ico: '🃏', label: 'PACZKA + 💎20', pack: 1, emeralds: 20 };
  if (lvl === 20) return { lvl, ico: '🃏', label: 'PACZKA + 🪙150', pack: 1, coins: 150 };
  if (lvl === 10) return { lvl, ico: '🃏', label: 'PACZKA KART', pack: 1 };
  if (lvl === 25) return { lvl, svg: 'drop', label: 'DROP + RAMKA', drop: true, dropLvl: 8, unlockFrame: true };
  if (lvl % 10 === 5) return { lvl, svg: 'drop', label: 'GWIEZDNY DROP', drop: true, dropLvl: Math.min(9, 4 + Math.floor(lvl / 10)) };
  if (lvl % 5 === 0) return { lvl, svg: 'gem', label: `+${10 + (lvl / 5) * 2} 💎`, emeralds: 10 + (lvl / 5) * 2 };
  if (lvl === 12 || lvl === 36) return { lvl, ico: '❄️', label: 'TARCZA SERII', freeze: 1 };
  if (lvl % 2 === 1) {
    const coins = 45 + Math.floor(lvl * 3.5);
    return { lvl, svg: 'coin', label: `+${coins} 🪙`, coins };
  }
  const pp = 20 + Math.floor(lvl * 1.5);
  return { lvl, ico: '⚡', label: `+${pp} ⚡`, pp };
}));

function isPureDropTier(t) {
  return Boolean(t?.drop && !t.coins && !t.pp && !t.emeralds && !t.freeze && !t.unlockFrame && !t.unlockTitle && !t.pack && !t.chaos);
}

function isPurePackTier(t) {
  return Boolean(t?.pack && !t.coins && !t.pp && !t.emeralds && !t.freeze && !t.unlockFrame && !t.unlockTitle && !t.drop && !t.chaos);
}

function openPacksSequentially(count, onAllDone) {
  let left = Math.max(0, Math.round(Number(count) || 0));
  const next = () => {
    if (left <= 0) { onAllDone?.(); return; }
    left -= 1;
    const opened = openPokemonPackModal({ consumeInventory: true, onDone: next });
    if (!opened) onAllDone?.();
  };
  next();
}

export function getCurrentSeasonInfo(dateObj = new Date()) {
  const m = dateObj.getMonth();
  const kind = (m === 11 || m <= 1) ? 'winter' : (m <= 4 ? 'spring' : (m <= 7 ? 'summer' : 'autumn'));
  const lastDay = new Date(dateObj.getFullYear(), m + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDay - dateObj.getDate() + 1);
  return { ...SEASON_THEMES[kind], kind, daysLeft };
}

export function getSeasonProgress(pet = loadPetState()) {
  const sp = pet?.seasonPass || { xp: 0, claimed: [], tailClaimed: 0 };
  return calcSeasonPassProgress(sp.xp, sp.claimed, sp.tailClaimed);
}

function claimSeasonTier(lvl) {
  const t = SEASON_TIERS.find((x) => x.lvl === lvl); if (!t) return null;
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tier < t.lvl || prog.claimed.includes(t.lvl)) return null;

  const info = getCurrentSeasonInfo();
  pet.seasonPass.claimed.push(t.lvl);
  const lines = [];
  if (t.coins) { pet.coins = (pet.coins || 0) + t.coins; lines.push(`🪙 +${t.coins} Monet`); }
  if (t.pp) { pet.powerPoints = (pet.powerPoints || 0) + t.pp; lines.push(`⚡ +${t.pp} Punktów Mocy`); }
  if (t.emeralds) { pet.emeralds = (pet.emeralds || 0) + t.emeralds; lines.push(`💎 +${t.emeralds} ${fmtEmeralds(t.emeralds)}`); }
  if (t.freeze) { pet.streakFreezes = Math.min(3, (pet.streakFreezes || 0) + t.freeze); lines.push('❄️ +1 Tarcza Serii!'); }
  if (t.unlockFrame && !pet.playerCard.unlockedFrames.includes(info.frameReward)) {
    pet.playerCard.unlockedFrames.push(info.frameReward);
    lines.push('🖼️ Odblokowano Ramkę Sezonową!');
  }
  if (t.unlockTitle && !pet.playerCard.unlockedTitles.includes(info.titleReward)) {
    pet.playerCard.unlockedTitles.push(info.titleReward);
    lines.push(`👑 Nowy Tytuł: „${info.titleReward}”!`);
  }
  savePetState(pet, true);

  let sh = { shardsAfter: pet.dropShards, dropsForged: 0 };
  if (t.drop) { sh = addDropShards(DROP_SHARDS_NEEDED, { level: t.dropLvl || 7, stars: 3 }); lines.unshift('🌟 +1 Gwiezdny Drop!'); }
  if (t.chaos) { addChaosDrop(`season_${t.lvl}`); lines.unshift('☄️ +1 CHAOS DROP!'); }
  if (t.pack) { addPokemonPack(t.pack); lines.unshift(`📦 +${t.pack} ${t.pack === 1 ? 'Paczka Kart Pokémon!' : 'Paczki Kart Pokémon!'}`); }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return {
    tier: t, lines,
    shardsAfter: sh.shardsAfter,
    dropReady: sh.dropsForged > 0,
    packCount: t.pack || 0
  };
}

function claimTailBonusDrop() {
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tailReady <= 0) return null;
  pet.seasonPass.tailClaimed = (pet.seasonPass.tailClaimed || 0) + 1;
  pet.coins = (pet.coins || 0) + 60;
  pet.powerPoints = (pet.powerPoints || 0) + 30;
  savePetState(pet, true);
  const sh = addDropShards(DROP_SHARDS_NEEDED, { level: 9, stars: 3 });
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return {
    lines: ['🌟 BONUSOWY GWIEZDNY DROP!', '🪙 +60 Monet', '⚡ +30 Punktów Mocy'],
    shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0
  };
}

function ensureSeasonStyles() {
  if (document.getElementById('kl-sf-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-sf-styles';
  s.textContent = `
    .sf-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; overflow:hidden; background:var(--sf-bg); }
    .sf-flakes { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; }
    .sf-flake { position:absolute; top:-28px; color:rgba(255,255,255,.55); text-shadow:0 0 8px rgba(186,230,253,.8); animation:sfFall linear infinite; }
    @keyframes sfFall { 0% { transform:translateY(-20px) rotate(0deg); opacity:0; } 12% { opacity:.85; } 88% { opacity:.65; } 100% { transform:translateY(112vh) rotate(160deg); opacity:0; } }
    .sf-top { position:relative; z-index:3; flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:max(7px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 7px max(12px,env(safe-area-inset-left)); background:rgba(8,18,46,.82); border-bottom:2.5px solid #090d1f; backdrop-filter:blur(4px); }
    .sf-navbtn { appearance:none; width:38px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .sf-head-mid { flex:1 1 auto; min-width:0; display:flex; align-items:center; gap:10px; flex-wrap:nowrap; }
    .sf-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.95rem; text-transform:uppercase; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:0 2px 0 #090d1f; }
    .sf-xpwrap { flex:0 1 200px; min-width:110px; display:flex; flex-direction:column; gap:2px; }
    .sf-xptxt { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.64rem; color:#ffe866; white-space:nowrap; }
    .sf-xpbar { width:100%; height:9px; border-radius:999px; background:#091026; border:1.5px solid #090d1f; overflow:hidden; }
    .sf-xpfill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); }
    .sf-days { flex-shrink:0; padding:3px 9px; border-radius:999px; border:2px solid #090d1f; background:rgba(14,165,233,.28); color:#e0f2fe; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; white-space:nowrap; }
    .sf-cur { flex-shrink:0; padding:3px 8px; border-radius:8px; border:2px solid #090d1f; background:#0c1433; color:#ffe84d; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.74rem; white-space:nowrap; }
    .sf-body { position:relative; z-index:2; flex:1 1 0%; min-height:0; display:flex; align-items:center; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; overscroll-behavior-x:contain; touch-action:pan-x; padding:12px max(18px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left)); }
    .sf-track { position:relative; display:flex; align-items:stretch; gap:12px; padding:6px 24px 6px 6px; min-width:max-content; height:min(238px, 68vh); }
    .sf-rail { position:absolute; left:0; right:0; bottom:18px; height:9px; background:#091026; border:2px solid #090d1f; border-radius:999px; z-index:0; }
    .sf-node { position:relative; z-index:1; width:112px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:8px; touch-action:pan-x; }
    .sf-card { width:100%; flex:1 1 0%; min-height:0; border:2.5px solid #090d1f; border-radius:14px; padding:10px 7px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:4px; box-shadow:0 5px 0 rgba(9,13,31,.85), inset 0 2px 0 rgba(255,255,255,.22); background:var(--sf-card); touch-action:pan-x; }
    .sf-card.ready { border-color:#ffe84d; box-shadow:0 0 0 2px #ffe84d, 0 5px 0 #090d1f, 0 0 18px rgba(255,232,77,.45); }
    .sf-card.done { opacity:.68; background:var(--sf-done); }
    .sf-card.chaos { background:linear-gradient(180deg,#059669,#064e3b); border-color:#6ee7b7; }
    .sf-card.pack { background:linear-gradient(180deg,#7c3aed,#4c1d95); border-color:#facc15; }
    .sf-ico { height:44px; display:flex; align-items:center; justify-content:center; font-size:2rem; filter:drop-shadow(0 3px 0 rgba(9,13,31,.38)); }
    .sf-lbl { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; color:#fff; line-height:1.12; text-shadow:0 1.5px 0 #090d1f; }
    .sf-btn { appearance:none; width:100%; padding:5px 4px; border-radius:8px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; cursor:pointer; box-shadow:0 2.5px 0 #7c3b04; }
    .sf-sub { font-size:0.64rem; color:#dbeafe; font-weight:800; opacity:.85; }
    .sf-num { min-width:32px; height:24px; padding:0 8px; border-radius:999px; border:2px solid #090d1f; background:#14224a; color:#bae6fd; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; display:inline-flex; align-items:center; justify-content:center; }
    .sf-num.reached { background:#ffe84d; color:#090d1f; }
    .sf-foot { position:relative; z-index:2; flex:0 0 auto; text-align:center; padding:0 12px max(6px,env(safe-area-inset-bottom)); font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; color:#dbeafe; text-shadow:0 1px 0 #090d1f; }
    @media (max-width: 680px) { .sf-days { display:none; } }
    @media (max-height: 400px) { .sf-track { height:196px; } .sf-ico { height:36px; font-size:1.75rem; } }
    @media (prefers-reduced-motion: reduce) { .sf-flake { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

function buildFlakesHtml(info) {
  const icons = info.flakes || ['❄', '✦', '·'];
  return Array.from({ length: 24 }, (_, i) => {
    const left = (i * 4.3 + (i % 3) * 1.9) % 98;
    const dur = 8 + (i % 6) * 2.1;
    const delay = -((i * 1.3) % 10);
    const size = 10 + (i % 4) * 5;
    return `<span class="sf-flake" style="left:${left.toFixed(1)}%;font-size:${size}px;animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s;">${icons[i % icons.length]}</span>`;
  }).join('');
}

export function openSeasonPassOverlay({ onChanged = null, onClose = null } = {}) {
  ensureSeasonStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div');
  overlay.className = 'sf-ov';
  document.body.appendChild(overlay);
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render(scrollKeep = null) {
    const pet = loadPetState();
    const info = getCurrentSeasonInfo();
    const prog = getSeasonProgress(pet);

    overlay.style.setProperty('--sf-bg', info.bg);
    overlay.style.setProperty('--sf-card', info.cardBg);
    overlay.style.setProperty('--sf-done', info.cardDone);

    const firstReady = SEASON_TIERS.find((t) => prog.tier >= t.lvl && !prog.claimed.includes(t.lvl));
    const focusLvl = firstReady ? firstReady.lvl : Math.min(SEASON_MAX_TIER, Math.max(1, prog.tier + 1));

    const tailHtml = `
      <div class="sf-node">
        <div class="sf-card chaos ${prog.tailReady > 0 ? 'ready' : ''}">
          <div class="sf-ico">${brawlIcon('drop', 36)}</div>
          <div class="sf-lbl">BONUS DROP<br/>+60🪙 +30⚡</div>
          ${prog.tailReady > 0
            ? `<button type="button" class="sf-btn" id="sf-claim-tail">ODBIERZ ×${prog.tailReady}</button>`
            : `<span class="sf-sub">Co ${SEASON_TAIL_STEP_XP} XP</span>`}
        </div>
        <div class="sf-num ${prog.tier >= SEASON_MAX_TIER ? 'reached' : ''}">50+</div>
      </div>`;

    overlay.innerHTML = `
      <div class="sf-flakes">${buildFlakesHtml(info)}</div>
      <div class="sf-top">
        <button type="button" class="sf-navbtn" id="sf-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="sf-head-mid">
          <div class="sf-title">${info.ico} ${info.name}</div>
          <div class="sf-xpwrap">
            <div class="sf-xptxt">Próg ${prog.tier}/${SEASON_MAX_TIER} &bull; ${prog.inTierXp}/${prog.neededXp} XP</div>
            <div class="sf-xpbar"><div class="sf-xpfill" style="width:${prog.pct}%;"></div></div>
          </div>
          <span class="sf-days">⏳ ${info.daysLeft} ${info.daysLeft === 1 ? 'dzień' : 'dni'}</span>
        </div>
        <span class="sf-cur">☄️ ${pet.pendingChaosDrops?.length || 0}</span>
        <button type="button" class="sf-navbtn" id="sf-home" aria-label="Lobby">${brawlIcon('home', 19)}</button>
      </div>
      <div class="sf-body" id="sf-scroll">
        <div class="sf-track">
          <div class="sf-rail"></div>
          ${SEASON_TIERS.map((t) => {
            const done = prog.claimed.includes(t.lvl);
            const ready = !done && prog.tier >= t.lvl;
            const needCum = getSeasonCumulativeXp(t.lvl);
            const iconHtml = t.svg ? brawlIcon(t.svg, 36) : (t.ico || '⭐');
            const cls = t.chaos ? 'chaos' : (t.pack ? 'pack' : '');
            return `<div class="sf-node" data-slvl="${t.lvl}">
              <div class="sf-card ${cls} ${done ? 'done' : (ready ? 'ready' : '')}">
                <div class="sf-ico">${iconHtml}</div>
                <div class="sf-lbl">${t.label}</div>
                ${done ? '<span class="sf-sub" style="color:#4ade80;">✓ Odebrano</span>'
                  : (ready ? `<button type="button" class="sf-btn" data-sea-claim="${t.lvl}">ODBIERZ!</button>`
                    : `<span class="sf-sub">${needCum} XP</span>`)}
              </div>
              <div class="sf-num ${prog.tier >= t.lvl ? 'reached' : ''}">${t.lvl}</div>
            </div>`;
          }).join('')}
          ${tailHtml}
        </div>
      </div>
      <div class="sf-foot">☄️ Poz. 30 & 50: CHAOS DROP &bull; 🃏 Co 10 progów: Paczka Kart Pokémon &bull; 👑 Finał: „${info.titleReward}”</div>`;

    const scrollEl = overlay.querySelector('#sf-scroll');
    if (scrollEl) {
      window.requestAnimationFrame(() => {
        if (scrollKeep !== null) { scrollEl.scrollLeft = scrollKeep; return; }
        const target = overlay.querySelector(`.sf-node[data-slvl="${focusLvl}"]`);
        if (target) scrollEl.scrollLeft = Math.max(0, target.offsetLeft - scrollEl.clientWidth * 0.28);
      });
    }

    overlay.querySelector('#sf-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#sf-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelectorAll('[data-sea-claim]').forEach((b) => b.addEventListener('click', () => {
      const keep = scrollEl?.scrollLeft || 0;
      const res = claimSeasonTier(Number(b.dataset.seaClaim)); if (!res) return;
      hapticChest(); onChanged?.();

      // Czysta Paczka lub czysty Drop -> OD RAZU otwieramy jak w Brawl Stars!
      if (isPurePackTier(res.tier)) {
        openPacksSequentially(res.packCount, () => { onChanged?.(); render(keep); });
        return;
      }
      if (isPureDropTier(res.tier)) {
        openStarDropModal({ onComplete: () => { onChanged?.(); render(keep); } });
        return;
      }

      openRewardRevealModal({
        title: `KARNET — POZIOM ${res.tier.lvl}!`,
        icon: res.tier.ico || '🎁',
        lines: res.lines,
        shardsAfter: res.tier.drop ? res.shardsAfter : null,
        dropReady: res.dropReady,
        packReady: res.packCount > 0,
        onOpenPack: () => openPacksSequentially(res.packCount, () => { onChanged?.(); render(keep); }),
        onOpenDrop: () => openStarDropModal({ onComplete: () => { onChanged?.(); render(keep); } }),
        onClose: () => render(keep)
      });
    }));
    overlay.querySelector('#sf-claim-tail')?.addEventListener('click', () => {
      const keep = scrollEl?.scrollLeft || 0;
      const res = claimTailBonusDrop(); if (!res) return;
      hapticChest(); onChanged?.();
      openRewardRevealModal({
        title: 'BONUSOWY DROP KARNETU!', icon: '🌟', lines: res.lines,
        shardsAfter: res.shardsAfter, dropReady: res.dropReady,
        onOpenDrop: () => openStarDropModal({ onComplete: () => { onChanged?.(); render(keep); } }),
        onClose: () => render(keep)
      });
    });
  }

  render();
}

// Zachowana kompatybilność dla starszych importów (np. core/rewards.js)
export function renderSeasonPassSection(hostEl, { onClaimed } = {}) {
  if (!hostEl) return;
  const info = getCurrentSeasonInfo();
  const prog = getSeasonProgress();
  hostEl.innerHTML = `<div style="text-align:center;padding:18px;border-radius:16px;background:${info.bg};border:2.5px solid #090d1f;">
    <div style="font-size:2.4rem;">${info.ico}</div>
    <h3 class="sc-txt" style="margin:6px 0;">${info.name} — Próg ${prog.tier}/${SEASON_MAX_TIER}</h3>
    <button type="button" class="sc-btn-yellow" id="sf-open-full" style="padding:10px 22px;cursor:pointer;">🎟️ OTWÓRZ PEŁNY KARNET</button>
  </div>`;
  hostEl.querySelector('#sf-open-full')?.addEventListener('click', () => {
    hapticTap();
    openSeasonPassOverlay({ onChanged: onClaimed, onClose: onClaimed });
  });
}