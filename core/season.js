/**
 * Królestwo Leny v14.0 — Poziomy 50-Progowy Karnet Sezonowy 1:1 jak „Sezon 57” Brawl Stars
 * Przewijana poziomo oś 1..50 | ⚡ + 🪙 + 💎 + Dropy + rzadkie ☄️ Chaos Dropy + 🃏 Paczki Pokémon
 */

import {
  loadPetState, savePetState, addDropShards, addChaosDrop, addPokemonPack, DROP_SHARDS_NEEDED
} from './petstate.js';
import {
  SEASON_MAX_TIER, SEASON_TAIL_STEP_XP, calcSeasonPassProgress, getSeasonCumulativeXp
} from './economy.js';
import { openRewardRevealModal } from './drops.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';

export const SEASON_STEP_XP = 100;

const SEASON_THEMES = Object.freeze({
  winter: { ico: '❄️', name: 'Sezon Zimowych Emeraldów', titleReward: 'Królowa Zimy',        frameReward: 'frame_cosmic',  bg: 'linear-gradient(135deg,#1d4ed8,#0e7490)', accent: '#7ae8ff' },
  spring: { ico: '🌸', name: 'Sezon Kwitnącej Sakury',   titleReward: 'Czarodziejka Sakury', frameReward: 'frame_sakura',  bg: 'linear-gradient(135deg,#db2777,#7c3aed)', accent: '#ff9ed0' },
  summer: { ico: '☀️', name: 'Sezon Kosmicznego Lata',   titleReward: 'Słoneczna Bohaterka', frameReward: 'frame_gold',    bg: 'linear-gradient(135deg,#ea580c,#ca8a04)', accent: '#ffe047' },
  autumn: { ico: '🍂', name: 'Sezon Złotych Czarów',     titleReward: 'Mistrzyni Czarów',    frameReward: 'frame_emerald', bg: 'linear-gradient(135deg,#7e22ce,#b45309)', accent: '#fbbf24' }
});

// Generacja zbalansowanych 50 progów (maraton na cały miesiąc, rzadkie Chaos Dropy i Paczki!)
export const SEASON_TIERS = Object.freeze(Array.from({ length: SEASON_MAX_TIER }, (_, i) => {
  const lvl = i + 1;
  if (lvl === 50) return { lvl, ico: '☄️', label: 'FINAŁ: CHAOS + 2×🃏', chaos: true, pack: 2, emeralds: 40, coins: 300, unlockTitle: true };
  if (lvl === 30) return { lvl, ico: '☄️', label: 'CHAOS DROP + 🃏', chaos: true, pack: 1, emeralds: 20 };
  if (lvl === 40) return { lvl, ico: '🃏', label: 'PACZKA KART + 💎20', pack: 1, emeralds: 20 };
  if (lvl === 20) return { lvl, ico: '🃏', label: 'PACZKA KART + 🪙150', pack: 1, coins: 150 };
  if (lvl === 10) return { lvl, ico: '🃏', label: 'PACZKA KART POKÉMON', pack: 1 };
  if (lvl === 25) return { lvl, svg: 'drop', label: 'DROP + RAMKA!', drop: true, dropLvl: 8, unlockFrame: true };
  if (lvl % 10 === 5) return { lvl, svg: 'drop', label: 'GWIEZDNY DROP', drop: true, dropLvl: Math.min(9, 4 + Math.floor(lvl / 10)) };
  if (lvl % 5 === 0) return { lvl, svg: 'gem', label: `+${10 + lvl / 5 * 2} 💎`, emeralds: 10 + (lvl / 5) * 2 };
  if (lvl === 12 || lvl === 36) return { lvl, ico: '❄️', label: 'TARCZA SERII ×1', freeze: 1 };
  if (lvl % 2 === 1) {
    const coins = 45 + Math.floor(lvl * 3.5);
    return { lvl, svg: 'coin', label: `+${coins} 🪙`, coins };
  }
  const pp = 20 + Math.floor(lvl * 1.5);
  return { lvl, ico: '⚡', label: `+${pp} ⚡`, pp };
}));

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
  if (t.emeralds) { pet.emeralds = (pet.emeralds || 0) + t.emeralds; lines.push(`💎 +${t.emeralds} Emeraldów`); }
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
  if (t.pack) { addPokemonPack(t.pack); lines.unshift(`🃏 +${t.pack} ${t.pack === 1 ? 'Paczka Kart Pokémon!' : 'Paczki Kart Pokémon!'}`); }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { tier: t, lines, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0 };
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
    shardsAfter: sh.shardsAfter,
    dropReady: sh.dropsForged > 0
  };
}

function ensureSeasonStyles() {
  if (document.getElementById('kl-sea-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-sea-styles';
  s.textContent = `
    .kl-sea-banner { border-radius:16px; border:2.5px solid #090d1f; padding:11px 14px; color:#fff; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; box-shadow:0 4px 0 #090d1f; margin-bottom:10px; }
    .kl-sea-bar { width:100%; height:10px; border-radius:999px; background:#090d1f; border:1.5px solid #090d1f; overflow:hidden; margin-top:4px; }
    .kl-sea-fill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); }
    .kl-sea-trackwrap { position:relative; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; overscroll-behavior-x:contain; padding:12px 10px 14px; border-radius:16px; border:2.5px solid #090d1f; background:linear-gradient(180deg, rgba(88,28,135,.85), rgba(30,27,75,.92)); box-shadow:inset 0 2px 12px rgba(0,0,0,.35); touch-action:pan-x; }
    .kl-sea-track { position:relative; display:flex; align-items:stretch; gap:12px; padding:4px 16px 4px 6px; min-width:max-content; }
    .kl-sea-rail { position:absolute; left:0; right:0; bottom:24px; height:8px; background:#0f172a; border:2px solid #090d1f; border-radius:999px; z-index:0; }
    .kl-sea-node { position:relative; z-index:1; width:104px; display:flex; flex-direction:column; align-items:center; gap:7px; }
    .kl-sea-tier { width:100%; flex:1; background:linear-gradient(180deg,#5b21b6,#3b0764); border:2.5px solid #090d1f; border-radius:12px; padding:8px 6px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:4px; box-shadow:0 4px 0 #090d1f; }
    .kl-sea-tier.ready { border-color:#ffe84d; background:linear-gradient(160deg,#92400e,#5b21b6); box-shadow:0 0 0 2px #ffe84d, 0 4px 0 #090d1f; }
    .kl-sea-tier.done { border-color:#15803d; opacity:.72; }
    .kl-sea-tier.grand { background:linear-gradient(160deg,#065f46,#4c1d95); border-color:#34d399; }
    .kl-sea-tier.pack { background:linear-gradient(160deg,#7c3aed,#9d174d); border-color:#facc15; }
    .kl-sea-ico { height:32px; display:flex; align-items:center; justify-content:center; font-size:1.65rem; }
    .kl-sea-num { min-width:28px; height:24px; padding:0 7px; border-radius:999px; border:2px solid #090d1f; background:#1e293b; color:#ffe84d; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; display:inline-flex; align-items:center; justify-content:center; }
    .kl-sea-num.reached { background:#ffe84d; color:#090d1f; }
  `;
  document.head.appendChild(s);
}

export function renderSeasonPassSection(hostEl, { onClaimed } = {}) {
  if (!hostEl) return;
  ensureSeasonStyles();
  const pet = loadPetState();
  const info = getCurrentSeasonInfo();
  const prog = getSeasonProgress(pet);

  let firstFocusLvl = 1;
  const firstReady = SEASON_TIERS.find((t) => prog.tier >= t.lvl && !prog.claimed.includes(t.lvl));
  firstFocusLvl = firstReady ? firstReady.lvl : Math.min(SEASON_MAX_TIER, Math.max(1, prog.tier + 1));

  const tailHtml = `
    <div class="kl-sea-node">
      <div class="kl-sea-tier grand ${prog.tailReady > 0 ? 'ready' : ''}">
        <div class="kl-sea-ico">${brawlIcon('drop', 30)}</div>
        <strong style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.68rem;color:#fff;">DROP +60🪙 +30⚡</strong>
        <div style="margin-top:auto;width:100%;">
          ${prog.tailReady > 0
            ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:4px;font-size:0.68rem;" id="kl-sea-claim-tail">×${prog.tailReady}!</button>`
            : `<span style="font-size:0.62rem;color:#cbd5e1;font-weight:800;">Co ${SEASON_TAIL_STEP_XP} XP</span>`}
        </div>
      </div>
      <div class="kl-sea-num ${prog.tier >= SEASON_MAX_TIER ? 'reached' : ''}">50+</div>
    </div>`;

  hostEl.innerHTML = `
    <div class="kl-sea-banner" style="background:${info.bg};">
      <div style="flex:1 1 220px;">
        <strong class="sc-txt" style="font-size:1.02rem;">${info.ico} ${info.name}</strong>
        <div style="font-size:0.78rem;color:#eef6ff;margin-top:2px;font-weight:800;">
          Próg: <strong>${prog.tier} / ${SEASON_MAX_TIER}</strong> (${prog.inTierXp}/${prog.neededXp} XP) &bull; Zostało <strong>${info.daysLeft} dni</strong>
        </div>
        <div class="kl-sea-bar"><div class="kl-sea-fill" style="width:${prog.pct}%;"></div></div>
      </div>
      <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;background:rgba(9,13,31,.62);border:2px solid #ffe84d;border-radius:10px;padding:5px 10px;color:#ffe866;">
        ☄️ POZ. 30 & 50: CHAOS DROP!<br/>🃏 FINAŁ: „${info.titleReward}”
      </div>
    </div>
    <div class="kl-sea-trackwrap" id="kl-sea-scroll">
      <div class="kl-sea-track">
        <div class="kl-sea-rail"></div>
        ${SEASON_TIERS.map((t) => {
          const done = prog.claimed.includes(t.lvl);
          const ready = !done && prog.tier >= t.lvl;
          const needCum = getSeasonCumulativeXp(t.lvl);
          const iconHtml = t.svg ? brawlIcon(t.svg, 30) : (t.ico || '⭐');
          const cls = t.chaos ? 'grand' : (t.pack ? 'pack' : '');
          return `<div class="kl-sea-node" data-slvl="${t.lvl}">
            <div class="kl-sea-tier ${cls} ${done ? 'done' : (ready ? 'ready' : '')}">
              <div class="kl-sea-ico">${iconHtml}</div>
              <strong style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.66rem;color:#fff;line-height:1.1;">${t.label}</strong>
              <div style="margin-top:auto;width:100%;">
                ${done ? '<span style="font-size:0.68rem;color:#63f56e;font-weight:800;">✓</span>'
                  : (ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:4px;font-size:0.68rem;" data-sea-claim="${t.lvl}">ODBIERZ</button>`
                    : `<span style="font-size:0.6rem;color:#cbd5e1;font-weight:800;">${needCum} XP</span>`)}
              </div>
            </div>
            <div class="kl-sea-num ${prog.tier >= t.lvl ? 'reached' : ''}">${t.lvl}</div>
          </div>`;
        }).join('')}
        ${tailHtml}
      </div>
    </div>`;

  const wrap = hostEl.querySelector('#kl-sea-scroll');
  const focusEl = hostEl.querySelector(`.kl-sea-node[data-slvl="${firstFocusLvl}"]`);
  if (wrap && focusEl) {
    window.requestAnimationFrame(() => { wrap.scrollLeft = Math.max(0, focusEl.offsetLeft - wrap.clientWidth * 0.3); });
  }

  hostEl.querySelectorAll('[data-sea-claim]').forEach((b) => b.addEventListener('click', () => {
    hapticChest();
    const res = claimSeasonTier(Number(b.dataset.seaClaim));
    if (!res) return;
    openRewardRevealModal({
      title: `KARNET — POZIOM ${res.tier.lvl}!`,
      icon: res.tier.ico || '🎁', lines: res.lines,
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.()
    });
  }));

  hostEl.querySelector('#kl-sea-claim-tail')?.addEventListener('click', () => {
    hapticChest();
    const res = claimTailBonusDrop();
    if (!res) return;
    openRewardRevealModal({
      title: 'BONUSOWY DROP KARNETU!',
      icon: '🌟', lines: res.lines,
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.()
    });
  });
}
