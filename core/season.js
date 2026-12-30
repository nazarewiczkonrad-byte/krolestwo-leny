/**
 * Królestwo Leny v12.1 — 30-Poziomowy Skalowany Karnet Sezonowy „Brawl Pass”
 * Skalowane progi XP z core/economy.js | Monety + Emeraldy + 3D Dropy + Nieskończony Bonus po Poz. 30
 */

import {
  loadPetState, savePetState, addDropShards, DROP_SHARDS_NEEDED
} from './storage.js';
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

export const SEASON_TIERS = Object.freeze([
  { lvl: 1,  svg: 'coin',   label: '+80 Monet',           coins: 80 },
  { lvl: 2,  svg: 'gem',    label: '+15 Emeraldów',       emeralds: 15 },
  { lvl: 3,  svg: 'star',   label: '+2 Odłamki',          shards: 2 },
  { lvl: 4,  svg: 'coin',   label: '+110 Monet',          coins: 110 },
  { lvl: 5,  svg: 'drop',   label: '3D Gwiezdny Drop!',   drop: true, dropLvl: 5 },
  { lvl: 6,  svg: 'water',  label: '+3 Kropelki',         water: 3 },
  { lvl: 7,  svg: 'coin',   label: '+130 Monet',          coins: 130 },
  { lvl: 8,  svg: 'gem',    label: '+20 Emeraldów',       emeralds: 20 },
  { lvl: 9,  ico: '🧁',     label: 'Tęczowa Babeczka',    treat: 'rainbow_cupcake' },
  { lvl: 10, svg: 'drop',   label: '3D Drop + 150 🪙',    drop: true, dropLvl: 6, coins: 150 },
  { lvl: 11, svg: 'star',   label: '+3 Odłamki',          shards: 3 },
  { lvl: 12, ico: '❄️',     label: 'Tarcza Serii ×1',     freeze: 1 },
  { lvl: 13, svg: 'coin',   label: '+160 Monet',          coins: 160 },
  { lvl: 14, svg: 'gem',    label: '+25 Emeraldów',       emeralds: 25 },
  { lvl: 15, svg: 'drop',   label: '3D Drop + 30 💎!',    drop: true, dropLvl: 7, emeralds: 30 },
  { lvl: 16, svg: 'water',  label: '+4 Kropelki',         water: 4 },
  { lvl: 17, svg: 'coin',   label: '+190 Monet',          coins: 190 },
  { lvl: 18, svg: 'star',   label: '+3 Odłamki',          shards: 3 },
  { lvl: 19, ico: '🍹',     label: 'Gwiezdny Koktajl',    treat: 'star_cocktail' },
  { lvl: 20, svg: 'card',   label: '3D Drop + Ramka!',    drop: true, dropLvl: 8, unlockFrame: true, coins: 200 },
  { lvl: 21, svg: 'gem',    label: '+35 Emeraldów',       emeralds: 35 },
  { lvl: 22, svg: 'coin',   label: '+220 Monet',          coins: 220 },
  { lvl: 23, svg: 'star',   label: '+4 Odłamki',          shards: 4 },
  { lvl: 24, ico: '❄️',     label: 'Tarcza Serii ×1',     freeze: 1 },
  { lvl: 25, svg: 'drop',   label: 'Epicki Drop + 250 🪙',drop: true, dropLvl: 9, coins: 250 },
  { lvl: 26, svg: 'gem',    label: '+45 Emeraldów',       emeralds: 45 },
  { lvl: 27, svg: 'coin',   label: '+280 Monet',          coins: 280 },
  { lvl: 28, ico: '🫐',     label: 'Złota Jagoda',        treat: 'golden_berry' },
  { lvl: 29, svg: 'star',   label: '+5 Odłamków',         shards: 5 },
  { lvl: 30, svg: 'crown',  label: 'FINAŁ: Drop + Tytuł!',drop: true, dropLvl: 10, emeralds: 100, coins: 400, unlockTitle: true }
]);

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
    lines.unshift('🌟 WYKUTO 3D GWIEZDNY DROP!');
  } else if (t.shards) {
    sh = addDropShards(t.shards, { level: 6, stars: 2 });
    lines.unshift(`⭐ +${t.shards} Odłamki do 3D Dropu!`);
  }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { tier: t, lines, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0 };
}

function claimTailBonusDrop() {
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tailReady <= 0) return null;
  pet.seasonPass.tailClaimed = (pet.seasonPass.tailClaimed || 0) + 1;
  pet.coins = (pet.coins || 0) + 80;
  savePetState(pet, true);
  const sh = addDropShards(DROP_SHARDS_NEEDED, { level: 9, stars: 3 });
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return {
    lines: ['🌟 BONUSOWY 3D GWIEZDNY DROP!', '🪙 +80 Monet'],
    shardsAfter: sh.shardsAfter,
    dropReady: sh.dropsForged > 0
  };
}

function ensureSeasonStyles() {
  if (document.getElementById('kl-sea-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-sea-styles';
  s.textContent = `
    .kl-sea-banner { border-radius:16px; border:3.5px solid #090d1f; padding:12px 14px; color:#fff; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; box-shadow:0 5px 0 #090d1f; margin-bottom:11px; }
    .kl-sea-bar { width:100%; height:10px; border-radius:999px; background:#090d1f; border:2px solid #090d1f; overflow:hidden; margin-top:5px; }
    .kl-sea-fill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); }
    .kl-sea-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,138px),1fr)); gap:9px; }
    .kl-sea-tier { background:#121b3d; border:3px solid #090d1f; border-radius:12px; padding:9px 8px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:5px; box-shadow:0 4px 0 #090d1f; }
    .kl-sea-tier.ready { border-color:#ffe84d; background:linear-gradient(160deg,#7a4f0a,#1b2a66); box-shadow:0 0 0 1px #090d1f, 0 4px 0 #090d1f, 0 0 14px rgba(255,232,77,.42); }
    .kl-sea-tier.done { border-color:#15803d; opacity:.72; }
    .kl-sea-tier.grand { border-color:#ff7ac6; background:linear-gradient(160deg,#6b1b8a,#172459); }
    .kl-sea-ico { height:34px; display:flex; align-items:center; justify-content:center; font-size:1.65rem; }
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
    <div class="kl-sea-tier grand ${prog.tailReady > 0 ? 'ready' : ''}">
      <span style="font-family:var(--sc-font,system-ui);font-size:0.7rem;color:#ffe84d;">BONUS POZ. 30+</span>
      <div class="kl-sea-ico">${brawlIcon('drop', 32)}</div>
      <strong style="font-family:var(--sc-font,system-ui);font-size:0.74rem;color:#fff;">DROP + 80 🪙</strong>
      <div style="margin-top:auto;width:100%;">
        ${prog.tailReady > 0
          ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:5px;" id="kl-sea-claim-tail">ODBIERZ (×${prog.tailReady})</button>`
          : `<span style="font-size:0.68rem;color:#cbd5e1;font-weight:800;">Co ${SEASON_TAIL_STEP_XP} XP</span>`}
      </div>
    </div>`;

  hostEl.innerHTML = `
    <div class="kl-sea-banner" style="background:${info.bg};">
      <div style="flex:1 1 220px;">
        <strong class="sc-txt" style="font-size:1.06rem;">${info.ico} ${info.name}</strong>
        <div style="font-size:0.8rem;color:#eef6ff;margin-top:3px;font-weight:800;">
          Karnet: <strong>${prog.tier} / ${SEASON_MAX_TIER}</strong> (${prog.inTierXp}/${prog.neededXp} XP) &bull; Zostało <strong>${info.daysLeft} dni</strong>
        </div>
        <div class="kl-sea-bar"><div class="kl-sea-fill" style="width:${prog.pct}%;"></div></div>
      </div>
      <div style="font-family:var(--sc-font,system-ui);font-size:0.76rem;background:rgba(9,13,31,.62);border:2.5px solid #ffe84d;border-radius:11px;padding:6px 11px;color:#ffe866;">
        👑 FINAŁ POZ. 30:<br/>„${info.titleReward}” + 100 💎
      </div>
    </div>
    <div class="kl-sea-grid">
      ${SEASON_TIERS.map((t) => {
        const done = prog.claimed.includes(t.lvl);
        const ready = !done && prog.tier >= t.lvl;
        const needCum = getSeasonCumulativeXp(t.lvl);
        const iconHtml = t.svg ? brawlIcon(t.svg, 32) : (t.ico || '⭐');
        return `<div class="kl-sea-tier ${done ? 'done' : (ready ? 'ready' : '')} ${t.lvl === 30 ? 'grand' : ''}">
          <span style="font-family:var(--sc-font,system-ui);font-size:0.7rem;color:${info.accent};">POZIOM ${t.lvl}</span>
          <div class="kl-sea-ico">${iconHtml}</div>
          <strong style="font-family:var(--sc-font,system-ui);font-size:0.74rem;color:#fff;">${t.label}</strong>
          <div style="margin-top:auto;width:100%;">
            ${done ? '<span style="font-size:0.74rem;color:#63f56e;font-weight:900;">✓ Odebrano</span>'
              : (ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:5px;" data-sea-claim="${t.lvl}">ODBIERZ!</button>`
                : `<span style="font-size:0.68rem;color:#94a3b8;font-weight:800;">🔒 ${needCum} XP</span>`)}
          </div>
        </div>`;
      }).join('')}
      ${tailCardHtml}
    </div>`;

  hostEl.querySelectorAll('[data-sea-claim]').forEach((b) => b.addEventListener('click', () => {
    hapticChest();
    const res = claimSeasonTier(Number(b.dataset.seaClaim));
    if (!res) return;
    openRewardRevealModal({
      title: `KARNET SEZONU — POZIOM ${res.tier.lvl}!`,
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
