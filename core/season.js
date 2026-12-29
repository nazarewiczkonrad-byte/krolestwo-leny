/**
 * Królestwo Leny v9.0 — Miesięczne Sezony Tematyczne & 20-Poziomowy Królewski Karnet Sezonowy
 * Krok 5 | 100% offline z zegara urządzenia, darmowy Brawl Pass z ❄️ Tarczami Serii, Dropami 3D i Tytułem Sezonu
 */

import {
  clamp, loadPetState, savePetState, addDropShards, DROP_SHARDS_NEEDED
} from './storage.js';
import { openRewardRevealModal } from './drops.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap } from './haptics.js';

export const SEASON_STEP_XP = 60;

const SEASON_THEMES = Object.freeze({
  winter: { ico: '❄️', name: 'Sezon Zimowych Kryształów', titleReward: 'Królowa Zimy',        frameReward: 'frame_cosmic', bg: 'linear-gradient(135deg,#1d4ed8,#0e7490)', accent: '#7ae8ff' },
  spring: { ico: '🌸', name: 'Sezon Kwitnącej Sakury',    titleReward: 'Czarodziejka Sakury', frameReward: 'frame_sakura', bg: 'linear-gradient(135deg,#db2777,#7c3aed)', accent: '#ff9ed0' },
  summer: { ico: '☀️', name: 'Sezon Kosmicznego Lata',    titleReward: 'Słoneczna Bohaterka', frameReward: 'frame_gold',   bg: 'linear-gradient(135deg,#ea580c,#ca8a04)', accent: '#ffe047' },
  autumn: { ico: '🍂', name: 'Sezon Złotych Czarów',      titleReward: 'Mistrzyni Czarów',    frameReward: 'frame_emerald',bg: 'linear-gradient(135deg,#7e22ce,#b45309)', accent: '#fbbf24' }
});

export const SEASON_TIERS = Object.freeze([
  { lvl: 1,  ico: '💎', label: '+15 💎',                 emeralds: 15 },
  { lvl: 2,  ico: '⭐', label: '+2 Odłamki',             shards: 2 },
  { lvl: 3,  ico: '💧', label: '+2 Kropelki',            water: 2 },
  { lvl: 4,  ico: '🧁', label: 'Tęczowa Babeczka',       treat: 'rainbow_cupcake' },
  { lvl: 5,  ico: '🌟', label: '3D Gwiezdny Drop!',      drop: true, dropLvl: 6 },
  { lvl: 6,  ico: '💎', label: '+25 💎',                 emeralds: 25 },
  { lvl: 7,  ico: '⭐', label: '+2 Odłamki',             shards: 2 },
  { lvl: 8,  ico: '❄️', label: 'Tarcza Serii ×1',        freeze: 1 },
  { lvl: 9,  ico: '💧', label: '+3 Kropelki',            water: 3 },
  { lvl: 10, ico: '🌟', label: '3D Drop + 35 💎!',       drop: true, dropLvl: 7, emeralds: 35 },
  { lvl: 11, ico: '💎', label: '+30 💎',                 emeralds: 30 },
  { lvl: 12, ico: '⭐', label: '+3 Odłamki',             shards: 3 },
  { lvl: 13, ico: '🍹', label: 'Gwiezdny Koktajl',       treat: 'star_cocktail' },
  { lvl: 14, ico: '💧', label: '+3 Kropelki',            water: 3 },
  { lvl: 15, ico: '🖼️', label: '3D Drop + Ramka!',       drop: true, dropLvl: 8, unlockFrame: true },
  { lvl: 16, ico: '💎', label: '+45 💎',                 emeralds: 45 },
  { lvl: 17, ico: '⭐', label: '+3 Odłamki',             shards: 3 },
  { lvl: 18, ico: '❄️', label: 'Tarcza Serii ×1',        freeze: 1 },
  { lvl: 19, ico: '⭐', label: '+4 Odłamki',             shards: 4 },
  { lvl: 20, ico: '👑', label: 'FINAŁ: Drop + Tytuł!',   drop: true, dropLvl: 10, emeralds: 100, unlockTitle: true }
]);

export function getCurrentSeasonInfo(dateObj = new Date()) {
  const m = dateObj.getMonth(); // 0..11
  const kind = (m === 11 || m <= 1) ? 'winter' : (m <= 4 ? 'spring' : (m <= 7 ? 'summer' : 'autumn'));
  const lastDay = new Date(dateObj.getFullYear(), m + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDay - dateObj.getDate() + 1);
  return { ...SEASON_THEMES[kind], kind, daysLeft };
}

export function getSeasonProgress(pet = loadPetState()) {
  const sp = pet?.seasonPass || { xp: 0, claimed: [] };
  const xp = Math.max(0, Math.floor(Number(sp.xp) || 0));
  const tier = Math.min(20, Math.floor(xp / SEASON_STEP_XP));
  const inTierXp = tier >= 20 ? SEASON_STEP_XP : (xp % SEASON_STEP_XP);
  const pct = Math.round((inTierXp / SEASON_STEP_XP) * 100);
  const claimed = Array.isArray(sp.claimed) ? sp.claimed : [];
  const unclaimedCount = SEASON_TIERS.filter((t) => tier >= t.lvl && !claimed.includes(t.lvl)).length;
  return { xp, tier, inTierXp, pct, claimed, unclaimedCount };
}

function claimSeasonTier(lvl) {
  const t = SEASON_TIERS.find((x) => x.lvl === lvl); if (!t) return null;
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tier < t.lvl || prog.claimed.includes(t.lvl)) return null;

  const info = getCurrentSeasonInfo();
  pet.seasonPass.claimed.push(t.lvl);
  const lines = [];
  if (t.emeralds) { pet.emeralds += t.emeralds; lines.push(`💎 +${t.emeralds} Szmaragdów`); }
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

function ensureSeasonStyles() {
  if (document.getElementById('kl-sea-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-sea-styles';
  s.textContent = `
    .kl-sea-banner { border-radius:16px; border:2.5px solid #12172c; padding:12px 14px; color:#fff; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; box-shadow:0 5px 0 #0d1226; margin-bottom:11px; }
    .kl-sea-bar { width:100%; height:9px; border-radius:999px; background:rgba(0,0,0,.38); border:1.5px solid #11162a; overflow:hidden; margin-top:5px; }
    .kl-sea-fill { height:100%; background:linear-gradient(90deg,#5ef09b,#ffe047); }
    .kl-sea-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,142px),1fr)); gap:8px; }
    .kl-sea-tier { background:#121b3d; border:2px solid #223063; border-radius:14px; padding:9px 8px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:4px; }
    .kl-sea-tier.ready { border-color:#ffe047; background:linear-gradient(160deg,#594114,#1a234f); box-shadow:0 0 12px rgba(255,224,71,.3); }
    .kl-sea-tier.done { border-color:rgba(94,240,155,.45); opacity:.68; }
    .kl-sea-tier.grand { border-color:#ff85bc; }
  `;
  document.head.appendChild(s);
}

export function renderSeasonPassSection(hostEl, { onClaimed } = {}) {
  if (!hostEl) return;
  ensureSeasonStyles();
  const pet = loadPetState();
  const info = getCurrentSeasonInfo();
  const prog = getSeasonProgress(pet);

  hostEl.innerHTML = `
    <div class="kl-sea-banner" style="background:${info.bg};">
      <div style="flex:1 1 220px;">
        <strong style="font-size:1.05rem;color:#fff;text-shadow:0 2px 0 #11162a;">${info.ico} ${info.name}</strong>
        <div style="font-size:0.78rem;color:#eef6ff;margin-top:2px;">Poziom Karnetu: <strong>${prog.tier} / 20</strong> (${prog.inTierXp}/${SEASON_STEP_XP} XP) &bull; Zostało <strong>${info.daysLeft} dni</strong></div>
        <div class="kl-sea-bar"><div class="kl-sea-fill" style="width:${prog.pct}%;"></div></div>
      </div>
      <div style="font-size:0.78rem;font-weight:900;background:rgba(12,17,40,.55);border:2px solid #ffe047;border-radius:11px;padding:6px 10px;color:#ffe680;">
        👑 Finał Poz. 20:<br/>Tytuł „${info.titleReward}”
      </div>
    </div>
    <div class="kl-sea-grid">
      ${SEASON_TIERS.map((t) => {
        const done = prog.claimed.includes(t.lvl);
        const ready = !done && prog.tier >= t.lvl;
        return `<div class="kl-sea-tier ${done ? 'done' : (ready ? 'ready' : '')} ${t.lvl === 20 ? 'grand' : ''}">
          <span style="font-size:0.7rem;font-weight:900;color:${info.accent};">POZIOM ${t.lvl}</span>
          <span style="font-size:1.65rem;line-height:1.05;">${t.ico}</span>
          <strong style="font-size:0.74rem;color:#fff;">${t.label}</strong>
          <div style="margin-top:auto;width:100%;">
            ${done ? '<span style="font-size:0.72rem;color:#6ff2a6;font-weight:900;">✓ Odebrano</span>'
              : (ready ? `<button type="button" class="kl-pou-btn kl-pou-btn-gold" style="width:100%;padding:5px;" data-sea-claim="${t.lvl}">🎁 Odbierz</button>`
                : `<span style="font-size:0.7rem;color:#8fa3cc;">🔒 ${t.lvl * SEASON_STEP_XP} XP</span>`)}
          </div>
        </div>`;
      }).join('')}
    </div>`;

  hostEl.querySelectorAll('[data-sea-claim]').forEach((b) => b.addEventListener('click', () => {
    hapticTap();
    const res = claimSeasonTier(Number(b.dataset.seaClaim));
    if (!res) return;
    openRewardRevealModal({
      title: `KARNET SEZONU — POZIOM ${res.tier.lvl}!`,
      icon: res.tier.ico, lines: res.lines,
      shardsAfter: res.shardsAfter, dropReady: res.dropReady,
      onClose: () => onClaimed?.()
    });
  }));
}
