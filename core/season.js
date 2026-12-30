/**
 * Królestwo Leny v12.1 — 30-Poziomowy Skalowany Karnet Sezonowy 1:1 jak Brawl Pass!
 * Pozioma ścieżka nagród + powtarzalny Bonusowy Drop po 30. progu + Monety i Emeraldy
 */

import { loadPetState, savePetState, addDropShards, DROP_SHARDS_NEEDED } from './storage.js';
import {
  SEASON_TIERS, SEASON_MAX_TIER, SEASON_TAIL_XP,
  computeSeasonProgress, getSeasonCumulativeXp
} from './economy.js';
import { openRewardRevealModal } from './drops.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap } from './haptics.js';

export { SEASON_TIERS };

const SEASON_THEMES = Object.freeze({
  winter: { ico: '❄️', name: 'Sezon Zimowych Emeraldów', titleReward: 'Królowa Zimy',        frameReward: 'frame_cosmic', bg: 'linear-gradient(135deg,#1d4ed8,#0e7490)', accent: '#7ae8ff' },
  spring: { ico: '🌸', name: 'Sezon Kwitnącej Sakury',   titleReward: 'Czarodziejka Sakury', frameReward: 'frame_sakura', bg: 'linear-gradient(135deg,#db2777,#7c3aed)', accent: '#ff9ed0' },
  summer: { ico: '☀️', name: 'Sezon Kosmicznego Lata',   titleReward: 'Słoneczna Bohaterka', frameReward: 'frame_gold',   bg: 'linear-gradient(135deg,#ea580c,#ca8a04)', accent: '#ffe047' },
  autumn: { ico: '🍂', name: 'Sezon Złotych Czarów',     titleReward: 'Mistrzyni Czarów',    frameReward: 'frame_emerald',bg: 'linear-gradient(135deg,#7e22ce,#b45309)', accent: '#fbbf24' }
});

export function getCurrentSeasonInfo(dateObj = new Date()) {
  const m = dateObj.getMonth();
  const kind = (m === 11 || m <= 1) ? 'winter' : (m <= 4 ? 'spring' : (m <= 7 ? 'summer' : 'autumn'));
  const lastDay = new Date(dateObj.getFullYear(), m + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDay - dateObj.getDate() + 1);
  return { ...SEASON_THEMES[kind], kind, daysLeft };
}

export function getSeasonProgress(pet = loadPetState()) {
  return computeSeasonProgress(pet?.seasonPass);
}

function claimSeasonTier(lvl) {
  const t = SEASON_TIERS.find((x) => x.lvl === lvl); if (!t) return null;
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tier < t.lvl || prog.claimed.includes(t.lvl)) return null;

  const info = getCurrentSeasonInfo();
  pet.seasonPass.claimed.push(t.lvl);
  const lines = [];
  if (t.coins) { pet.coins += t.coins; lines.push(`🪙 +${t.coins} Monet`); }
  if (t.emeralds) { pet.emeralds += t.emeralds; lines.push(`💎 +${t.emeralds} Emeraldów`); }
  if (t.water) { pet.gardenPlant.waterDrops = Math.min(30, (pet.gardenPlant.waterDrops || 0) + t.water); lines.push(`💧 +${t.water} Kropelki Światła`); }
  if (t.treat) { pet.magicTreats[t.treat] = (pet.magicTreats[t.treat] || 0) + 1; lines.push('🧁 +1 Magiczny Przysmak'); }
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
  if (t.drop) {
    sh = addDropShards(DROP_SHARDS_NEEDED, { level: t.dropLvl || 7, stars: 3 });
    lines.unshift('🌟 WYKUTO GWIEZDNY DROP!');
  } else if (t.shards) {
    sh = addDropShards(t.shards, { level: 6, stars: 2 });
    lines.unshift(`⭐ +${t.shards} Odłamki Dropu!`);
  }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { tier: t, lines, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0 };
}

function claimSeasonTailBonus() {
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tailAvailable <= 0) return null;
  pet.seasonPass.tailClaimed = (pet.seasonPass.tailClaimed || 0) + 1;
  pet.coins += 120;
  savePetState(pet, true);
  const sh = addDropShards(DROP_SHARDS_NEEDED, { level: 8, stars: 3 });
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { lines: ['🌟 BONUSOWY GWIEZDNY DROP!', '🪙 +120 Monet'], shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0 };
}

function ensureSeasonStyles() {
  const old = document.getElementById('kl-sea-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-sea-styles';
  s.textContent = `
    .kl-sea-banner { border-radius:16px; border:3.5px solid #090d1f; padding:12px 14px; color:#fff; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; box-shadow:0 5px 0 #090d1f; margin-bottom:11px; }
    .kl-sea-bar { width:100%; height:11px; border-radius:999px; background:#090d1f; border:2px solid #090d1f; overflow:hidden; margin-top:5px; }
    .kl-sea-fill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); }
    .kl-sea-rail { display:flex; gap:10px; overflow-x:auto; -webkit-overflow-scrolling:touch; padding:4px 2px 10px; scroll-snap-type:x proximity; scrollbar-width:thin; scrollbar-color:#ffe84d #090d1f; }
    .kl-sea-tier { flex:0 0 132px; scroll-snap-align:start; background:#121b3d; border:3.5px solid #090d1f; border-radius:14px; padding:10px 8px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:6px; box-shadow:0 5px 0 #090d1f; }
    .kl-sea-tier.ready { border-color:#ffe84d; background:linear-gradient(180deg,#8c5a08,#291c09); box-shadow:0 0 0 2px #090d1f,0 5px 0 #090d1f,0 0 16px rgba(255,232,77,.45); }
    .kl-sea-tier.done { border-color:#15803d; opacity:.72; }
    .kl-sea-tier.grand { border-color:#ff7ac6; background:linear-gradient(180deg,#7c1d8c,#26124d); }
    .kl-sea-lvl { font-family:var(--sc-font,system-ui); font-size:0.74rem; color:#ffe84d; text-shadow:0 1.5px 0 #090d1f; }
  `;
  document.head.appendChild(s);
}

export function renderSeasonPassSection(hostEl, { onClaimed } = {}) {
  if (!hostEl) return;
  ensureSeasonStyles();
  const pet = loadPetState();
  const info = getCurrentSeasonInfo();
  const prog = getSeasonProgress(pet);

  const tailCardHtml = `
    <div class="kl-sea-tier grand ${prog.tailAvailable > 0 ? 'ready' : ''}">
      <span class="kl-sea-lvl">BONUS ∞</span>
      <span style="display:flex;align-items:center;justify-content:center;height:40px;">${brawlIcon('drop', 38)}</span>
      <strong style="font-size:0.74rem;color:#fff;">Drop + 120 Monet</strong>
      <div style="margin-top:auto;width:100%;">
        ${prog.tailAvailable > 0
          ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:5px;" id="kl-sea-tail-btn">🎁 ODBIERZ (×${prog.tailAvailable})</button>`
          : `<span style="font-size:0.68rem;color:#e9d5ff;">Co ${SEASON_TAIL_XP} XP po poz. 30</span>`}
      </div>
    </div>`;

  hostEl.innerHTML = `
    <div class="kl-sea-banner" style="background:${info.bg};">
      <div style="flex:1 1 240px;">
        <div style="display:flex;align-items:center;gap:7px;">
          ${brawlIcon('ticket', 28)}
          <strong class="sc-txt" style="font-size:1.05rem;">${info.name}</strong>
        </div>
        <div style="font-size:0.8rem;color:#eef6ff;margin-top:3px;font-weight:800;">
          Próg: <strong>${prog.tier} / ${SEASON_MAX_TIER}</strong> &bull; XP: <strong>${prog.inTierXp} / ${prog.neededXp}</strong> &bull; Zostało <strong>${info.daysLeft} dni</strong>
        </div>
        <div class="kl-sea-bar"><div class="kl-sea-fill" style="width:${prog.pct}%;"></div></div>
      </div>
      <div style="font-family:var(--sc-font,system-ui);font-size:0.78rem;background:rgba(9,13,31,.65);border:2.5px solid #ffe84d;border-radius:11px;padding:7px 11px;color:#ffe680;">
        👑 FINAŁ POZ. 30:<br/>+100 💎 • +500 🪙 • „${info.titleReward}”
      </div>
    </div>
    <div class="kl-sea-rail" id="kl-sea-rail">
      ${SEASON_TIERS.map((t) => {
        const done = prog.claimed.includes(t.lvl);
        const ready = !done && prog.tier >= t.lvl;
        const cumXp = getSeasonCumulativeXp(t.lvl);
        return `<div class="kl-sea-tier ${done ? 'done' : (ready ? 'ready' : '')} ${t.lvl === 30 ? 'grand' : ''}">
          <span class="kl-sea-lvl">POZIOM ${t.lvl}</span>
          <span style="display:flex;align-items:center;justify-content:center;height:40px;">${brawlIcon(t.ico, 36)}</span>
          <strong style="font-size:0.74rem;color:#fff;min-height:28px;display:flex;align-items:center;">${t.label}</strong>
          <div style="margin-top:auto;width:100%;">
            ${done ? '<span style="font-size:0.74rem;color:#6ff2a6;font-weight:900;">✓ Odebrano</span>'
              : (ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:5px;" data-sea-claim="${t.lvl}">🎁 ODBIERZ</button>`
                : `<span style="font-size:0.68rem;color:#93c5fd;font-weight:800;">🔒 ${cumXp} XP</span>`)}
          </div>
        </div>`;
      }).join('')}
      ${tailCardHtml}
    </div>`;

  // Przewiń automatycznie do pierwszego gotowego do odbioru lub aktualnego progu!
  const rail = hostEl.querySelector('#kl-sea-rail');
  const focusCard = rail?.querySelector('.kl-sea-tier.ready') || rail?.children[Math.max(0, prog.tier - 1)];
  if (rail && focusCard) rail.scrollLeft = Math.max(0, focusCard.offsetLeft - 24);

  hostEl.querySelectorAll('[data-sea-claim]').forEach((b) => b.addEventListener('click', () => {
    hapticTap();
    const res = claimSeasonTier(Number(b.dataset.seaClaim));
    if (!res) return;
    openRewardRevealModal({
      title: `KARNET SEZONU — POZIOM ${res.tier.lvl}!`,
      icon: '🎟️', lines: res.lines,
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.()
    });
  }));
  hostEl.querySelector('#kl-sea-tail-btn')?.addEventListener('click', () => {
    hapticTap();
    const res = claimSeasonTailBonus();
    if (!res) return;
    openRewardRevealModal({
      title: 'BONUSOWY DROP KARNETU!',
      icon: '🌟', lines: res.lines,
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.()
    });
  });
}
