/**
 * Królestwo Leny v10.0 — Mądry Plan Dnia (Supercell Edition: 4px tusz, błysk & ikony SVG)
 * Krok 6 v10 | 1 wielki przycisk START + podpowiedź Odłamków 7/7 + animowany odbiór bonusu Wyprawy!
 */

import { getTodayKey, loadPetState, loadParentConfig, getMaxUnlockedLevel, claimAdventureBonus, DROP_SHARDS_NEEDED } from './storage.js';
import { openRewardRevealModal } from './drops.js';
import { brawlIcon } from './brawl_icons.js';
import { getGamesByIsland, getPlGames, getPatchActionGames } from '../games/registry.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap } from './haptics.js';

function escapeHtml(str) { return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function hashSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i += 1) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h >>> 0); }
function pickFrom(pool, offset) { return (!Array.isArray(pool) || !pool.length) ? null : pool[offset % pool.length]; }

function recommendedLevel(pet, gameId, therapyMode, unlockAll) {
  const plIds = ['gabor', 'flankers', 'crowding', 'vernier', 'hunt', 'mot', 'contour', 'motion', 'reading'];
  const starKey = (therapyMode === 'patch' && !plIds.includes(gameId)) ? `${gameId}__patch` : gameId;
  const maxUnlocked = getMaxUnlockedLevel(pet, starKey, unlockAll); const map = pet.stars?.[starKey] || {};
  for (let lvl = 1; lvl <= maxUnlocked; lvl += 1) if ((map[String(lvl)] || 0) < 2) return lvl;
  return maxUnlocked;
}

export function getDailyAdventure(therapyMode = 'dichoptic', pet = loadPetState(), cfg = loadParentConfig()) {
  const mode = therapyMode === 'patch' ? 'patch' : 'dichoptic';
  const today = getTodayKey(); const seed = hashSeed(`${today}:${mode}`);
  let rawSteps = [];
  if (mode === 'patch') {
    const plAll = getPlGames().filter((g) => g.available); const acAll = getPatchActionGames().filter((g) => g.available);
    const sharpPool = plAll.filter((g) => ['gabor', 'flankers', 'crowding', 'vernier', 'hunt'].includes(g.id));
    const advPool = plAll.filter((g) => ['mot', 'contour', 'motion', 'reading'].includes(g.id));
    const s1 = pickFrom(sharpPool.length ? sharpPool : plAll, seed);
    const s2Pool = (advPool.length ? advPool : plAll).filter((g) => g.id !== s1?.id);
    const s2 = pickFrom(s2Pool.length ? s2Pool : plAll, seed + 7);
    const s3 = pickFrom(acAll, seed + 13);
    rawSteps = [s1 ? { role: 'Ostrość', game: s1 } : null, s2 ? { role: 'Uwaga/Ruch', game: s2 } : null, s3 ? { role: 'Akcja', game: s3 } : null].filter(Boolean);
  } else {
    const s1 = pickFrom(getGamesByIsland(1).filter((g) => g.available), seed);
    const s2 = pickFrom(getGamesByIsland(2).filter((g) => g.available), seed + 5);
    const s3 = pickFrom([...getGamesByIsland(3), ...getGamesByIsland(4)].filter((g) => g.available), seed + 11);
    rawSteps = [s1 ? { role: 'Refleks', game: s1 } : null, s2 ? { role: 'Sakkady', game: s2 } : null, s3 ? { role: 'Fuzja', game: s3 } : null].filter(Boolean);
  }
  const prog = pet.daily?.adventures?.[mode] || { completed: [], bonusClaimed: false };
  const doneSet = new Set(prog.completed || []);
  const steps = rawSteps.map((st, i) => ({ index: i + 1, role: st.role, gameId: st.game.id, name: st.game.name, icon: st.game.icon, level: recommendedLevel(pet, st.game.id, mode, cfg.unlockAllLevels), done: doneSet.has(st.game.id) }));
  const doneCount = steps.filter((s) => s.done).length;
  return { mode, date: today, steps, doneCount, totalCount: steps.length, allDone: steps.length > 0 && doneCount >= steps.length, bonusClaimed: Boolean(prog.bonusClaimed), nextStep: steps.find((s) => !s.done) || null };
}

function ensureAdventureStyles() {
  let style = document.getElementById('kl-adv-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-adv-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-adv-card { width:100%; box-sizing:border-box; border-radius:18px; padding:14px 16px; background:linear-gradient(180deg,#8d21b8,#4a0e80); border:4px solid #090d1f; box-shadow:0 7px 0 #090d1f,inset 0 3px 0 rgba(255,255,255,.28); display:flex; flex-direction:column; gap:10px; }
    .kl-adv-card.patch { background:linear-gradient(180deg,#0c75b8,#083e75); }
    .kl-adv-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-adv-title { margin:0; display:inline-flex; align-items:center; gap:7px; font-family:var(--sc-font,system-ui); font-size:1.08rem; font-weight:900; text-transform:uppercase; color:#fff; text-shadow:-2px -2px 0 #090d1f,2px -2px 0 #090d1f,-2px 2px 0 #090d1f,2px 2px 0 #090d1f,0 3px 0 #090d1f; }
    .kl-adv-smart { display:inline-flex; align-items:center; gap:5px; font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:900; color:#ffe866; background:#0c1433; border:2.5px solid #090d1f; border-radius:9px; padding:3px 10px; transform:skewX(-6deg); }
    .kl-adv-steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .kl-adv-step { appearance:none; text-align:left; background:#141f4d; border:3px solid #090d1f; border-radius:12px; padding:9px 10px; color:#e6eeff; cursor:pointer; display:flex; flex-direction:column; gap:3px; min-width:0; box-shadow:0 4px 0 #090d1f; }
    .kl-adv-step.next { background:linear-gradient(180deg,#ffbd1a,#d96b0b); color:#090d1f; }
    .kl-adv-step.done { background:linear-gradient(180deg,#22c55e,#15803d); color:#fff; }
    .kl-adv-s-top { display:flex; align-items:center; justify-content:space-between; font-family:var(--sc-font,system-ui); font-size:0.68rem; font-weight:900; text-transform:uppercase; opacity:0.95; }
    .kl-adv-s-name { font-family:var(--sc-font,system-ui); font-size:0.84rem; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .kl-adv-cta { appearance:none; width:100%; border:3.5px solid #090d1f; background:linear-gradient(180deg,#fff05c,#ffbd1a 55%,#e67608); color:#fff; font-family:var(--sc-font,system-ui); font-weight:900; font-size:1.05rem; text-transform:uppercase; padding:12px 16px; border-radius:12px; cursor:pointer; box-shadow:0 5px 0 #873e03,inset 0 3px 0 rgba(255,255,255,.6); text-shadow:-1.5px -1.5px 0 #090d1f,1.5px -1.5px 0 #090d1f,-1.5px 1.5px 0 #090d1f,1.5px 1.5px 0 #090d1f,0 2.5px 0 #090d1f; display:inline-flex; align-items:center; justify-content:center; gap:8px; }
    .kl-adv-card.patch .kl-adv-cta { background:linear-gradient(180deg,#5ce1ff,#1d64e8); box-shadow:0 5px 0 #0c3178,inset 0 3px 0 rgba(255,255,255,.5); }
    .kl-adv-cta:active { transform:translateY(3px); }
    @media (max-width:480px) { .kl-adv-steps { grid-template-columns:1fr; } }
  `;
}

export function buildAdventureCardHtml(therapyMode = 'dichoptic') {
  ensureAdventureStyles();
  const pet = loadPetState(); const adv = getDailyAdventure(therapyMode, pet); const isPatch = adv.mode === 'patch';
  const leftShards = Math.max(1, DROP_SHARDS_NEEDED - (pet.dropShards || 0));

  const stepsHtml = adv.steps.map((s) => {
    const isNext = adv.nextStep && adv.nextStep.gameId === s.gameId;
    return `<button type="button" class="kl-adv-step ${s.done ? 'done' : (isNext ? 'next' : '')}" data-adv-launch="${s.gameId}" data-adv-mode="${adv.mode}" data-adv-lvl="${s.level}"><div class="kl-adv-s-top"><span>${s.done ? '✓' : `Krok ${s.index}`} • ${escapeHtml(s.role)}</span><span>Poz.${s.level}</span></div><div class="kl-adv-s-name">${s.icon} ${escapeHtml(s.name)}</div></button>`;
  }).join('');

  let ctaHtml = '';
  if (adv.allDone && !adv.bonusClaimed) ctaHtml = `<button type="button" class="kl-adv-cta" data-adv-claim="${adv.mode}">${brawlIcon('chest', 22)} ODBIERZ SKARB WYPRAWY (+2★ • +20💎)</button>`;
  else if (adv.allDone && adv.bonusClaimed) ctaHtml = `<div style="text-align:center;font-family:var(--sc-font,system-ui);font-size:0.88rem;color:#6ff2a6;text-shadow:0 2px 0 #090d1f;">✓ DZISIEJSZA WYPRAWA UKOŃCZONA!</div>`;
  else if (adv.nextStep) ctaHtml = `<button type="button" class="kl-adv-cta" data-adv-launch="${adv.nextStep.gameId}" data-adv-mode="${adv.mode}" data-adv-lvl="${adv.nextStep.level}">${brawlIcon('play', 20)} START (${adv.doneCount + 1}/${adv.totalCount}): ${escapeHtml(adv.nextStep.name)}</button>`;

  return `<section class="kl-adv-card ${isPatch ? 'patch' : ''}"><div class="kl-adv-head"><h3 class="kl-adv-title">${brawlIcon(isPatch ? 'patch' : 'glasses', 22)} ${isPatch ? 'Plan Dnia — Taśma' : 'Plan Dnia — R/G'}</h3><span class="kl-adv-smart">${brawlIcon('drop', 16)} ${leftShards === 1 ? '1★ do Dropu!' : `Do Dropu: ${leftShards}★`} • ${adv.doneCount}/${adv.totalCount}</span></div><div class="kl-adv-steps">${stepsHtml}</div>${ctaHtml}</section>`;
}

export function bindAdventureCard(rootEl, { onLaunch, onClaimed } = {}) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-adv-launch]').forEach((btn) => btn.addEventListener('click', () => { hapticTap(); onLaunch?.({ gameId: btn.dataset.advLaunch, therapyMode: btn.dataset.advMode === 'patch' ? 'patch' : 'dichoptic', level: Number(btn.dataset.advLvl) || 1 }); }));
  rootEl.querySelectorAll('[data-adv-claim]').forEach((btn) => btn.addEventListener('click', () => {
    const mode = btn.dataset.advClaim === 'patch' ? 'patch' : 'dichoptic';
    const before = loadPetState().pendingDrops?.length || 0; const updated = claimAdventureBonus(mode); if (!updated) return;
    if (isCloudConfigured()) syncPetState().catch(() => {});
    openRewardRevealModal({ title: 'WYPRAWA DNIA UKOŃCZONA!', icon: '🗺️', lines: ['⭐ +2 Odłamki do 3D Dropu!', '💎 +20 Szmaragdów', '🎟️ +40 XP Karnetu Sezonu!'], shardsAfter: updated.dropShards, dropReady: (updated.pendingDrops?.length || 0) > before, onClose: () => onClaimed?.(mode) });
  }));
}
