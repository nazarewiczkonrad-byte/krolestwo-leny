/**
 * Królestwo Leny v12.1 — Zakładka „Nagrody” Brawl-Like (Monety + Emeraldy + Karnet 30 progów + Kolekcja)
 * Ikony super jakości SVG + Lilita One + 24 Karty Kolekcjonerskie + Ścieżka Nagród
 */

import {
  loadPetState, savePetState, getXpProgress, getGameStars, getWeekdayIndexMon0,
  claimWeeklyStickerChest, claimPuzzlePostcard, addDropShards, WEEK_STICKERS, DROP_SHARDS_NEEDED
} from './storage.js';
import { renderMissionsSection, countAvailableMissionRewards, evaluateBadges, BADGES_CATALOG } from './missions.js';
import { LEVEL_MILESTONES, SHOP_ITEMS, getMasterTitle } from './pou.js';
import { COLLECTIBLE_CARDS, openStarDropModal, openRewardRevealModal } from './drops.js';
import { getSeasonProgress, renderSeasonPassSection } from './season.js';
import { openPlayerCardEditor } from './playercard.js';
import { openWeeklyEyeTestModal, getLatestEyeTestSummary } from './eyetest.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { ISLANDS, getGamesByIsland } from '../games/registry.js';
import { hapticTap, hapticChest } from './haptics.js';
import { buildPostcardTabHtml, openRoyalDiplomaModal } from './rewards_extra.js';
import { staggerCards } from './ui_juice.js';

const WEEK_DAY_LABELS = Object.freeze(['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nd']);
const RARITY_LABELS = Object.freeze({ common: 'ZWYKŁA', rare: 'RZADKA', epic: 'EPICKA', legendary: '★ HOLO' });

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function formatShortDate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? `${m[3]}.${m[2]}` : String(d || ''); }
function countModeStars(pet, mode) { return ISLANDS.filter((i) => i.mode === mode).reduce((sum, isl) => sum + getGamesByIsland(isl.id).reduce((s, g) => s + getGameStars(pet, g.id).total, 0), 0); }

function ensureWeeklyCalendarStyles() {
  let style = document.getElementById('kl-wcal-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-wcal-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-wcal-card { width:100%; box-sizing:border-box; padding:12px 14px; display:flex; flex-direction:column; gap:8px; }
    .kl-wcal-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-wcal-title { font-family:var(--sc-font,system-ui); font-size:0.96rem; text-transform:uppercase; color:#ffe84d; text-shadow:0 2px 0 #090d1f; }
    .kl-wcal-pill { font-family:var(--sc-font,system-ui); font-size:0.74rem; color:#fff2b8; background:#0b1433; border:2.5px solid #090d1f; border-radius:9px; padding:2px 9px; white-space:nowrap; }
    .kl-wcal-days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px; width:100%; }
    .kl-wcal-day { background:#0c173d; border:3px solid #090d1f; border-radius:11px; padding:5px 2px; display:flex; flex-direction:column; align-items:center; gap:2px; box-shadow:0 3px 0 #090d1f; }
    .kl-wcal-day.today { border-color:#ffe84d; }
    .kl-wcal-day.done { background:linear-gradient(180deg,#4ade80,#15803d); }
    .kl-wcal-circle { width:28px; height:28px; border-radius:999px; display:flex; align-items:center; justify-content:center; font-size:1rem; background:rgba(9,13,31,.28); }
    .kl-wcal-lbl { font-family:var(--sc-font,system-ui); font-size:0.66rem; color:#e6f2ff; }
    .kl-wcal-claim { appearance:none; width:100%; border:3px solid #090d1f; background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; font-family:var(--sc-font,system-ui); font-size:0.92rem; padding:9px 14px; border-radius:12px; cursor:pointer; box-shadow:0 4px 0 #873e03; }
    .kl-wcal-claimed { font-size:0.8rem; font-weight:900; color:#6ff2a6; }
    .kl-wcal-foot { display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; font-size:0.78rem; color:#e0ecff; font-weight:800; }
  `;
}

export function buildWeeklyCalendarCardHtml(pet = loadPetState(), opts = {}) {
  ensureWeeklyCalendarStyles();
  const cal = pet?.weeklyCalendar || { days: [], chestClaimed: false };
  const daysSet = new Set(Array.isArray(cal.days) ? cal.days : []); const todayIdx = getWeekdayIndexMon0(); const count = daysSet.size;
  const canClaim = count >= 5 && !cal.chestClaimed;
  const daysHtml = WEEK_DAY_LABELS.map((lbl, idx) => { const done = daysSet.has(idx); const isToday = idx === todayIdx; return `<div class="kl-wcal-day ${done ? 'done' : ''} ${isToday ? 'today' : ''}"><div class="kl-wcal-circle">${done ? WEEK_STICKERS[idx] : (idx === 6 ? '👑' : (isToday ? '🎯' : '○'))}</div><div class="kl-wcal-lbl">${lbl}</div></div>`; }).join('');
  const foot = cal.chestClaimed ? `<div class="kl-wcal-claimed">✓ Królewska Nagroda Tygodnia odebrana!</div>`
    : (canClaim ? '<button type="button" class="kl-wcal-claim" data-claim-weekly-chest="1">ODBIERZ 3D DROP TYGODNIA (+45 💎 +180 🪙)</button>' : `<div class="kl-wcal-foot"><span>1 runda dziennie = 1 naklejka!</span><span>Do 3D Dropu: <strong>jeszcze ${5 - count}</strong></span></div>`);
  return `<section class="kl-wcal-card ${opts.compact ? 'compact' : ''}"><div class="kl-wcal-head"><span class="kl-wcal-title">Kalendarz Tygodnia</span><span class="kl-wcal-pill">${count}/5 do Dropu</span></div><div class="kl-wcal-days">${daysHtml}</div>${foot}</section>`;
}

export function bindWeeklyCalendarCard(container, opts = {}) {
  if (!container) return;
  container.querySelectorAll('[data-claim-weekly-chest]').forEach((btn) => btn.addEventListener('click', () => {
    const updated = claimWeeklyStickerChest(); if (!updated) return; hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
    openRewardRevealModal({ title: 'KRÓLEWSKA NAGRODA TYGODNIA!', icon: '👑', lines: ['🌟 +1 Pełny 3D Gwiezdny Drop!', '💎 +45 Emeraldów', '🪙 +180 Monet', '🧁 +1 Tęczowa Babeczka'], shardsAfter: updated.dropShards, dropReady: true, onClose: () => opts.onClaimed?.(updated) });
  }));
}

function ensureRewardsStyles() {
  ensureWeeklyCalendarStyles();
  let style = document.getElementById('kl-rw-styles');
  if (!style) { style = document.createElement('style'); style.id = 'kl-rw-styles'; document.head.appendChild(style); }
  style.textContent = `
    .kl-rw-wrap { display:flex; flex-direction:column; gap:12px; width:100%; max-width:1020px; margin:0 auto; padding:2px 0 28px; color:#f8f5ec; box-sizing:border-box; }
    .kl-rw-hero { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:12px 15px; }
    .kl-rw-shbar { display:flex; align-items:center; gap:5px; margin-top:4px; }
    .kl-rw-sh { width:24px; height:24px; border-radius:7px; border:2.5px solid #090d1f; background:#0b1433; display:flex; align-items:center; justify-content:center; font-size:0.82rem; color:#475569; }
    .kl-rw-sh.on { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; }
    .kl-rw-card { padding:14px; }
    .kl-rw-tabs { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:10px; }
    .kl-rw-pill { appearance:none; display:inline-flex; align-items:center; gap:5px; padding:7px 12px; border-radius:10px; border:3px solid #090d1f; background:linear-gradient(180deg,#2b54b8,#1a3378); color:#e4ecff; font-family:var(--sc-font,system-ui); font-size:0.78rem; text-transform:uppercase; cursor:pointer; box-shadow:0 4px 0 #090d1f; }
    .kl-rw-pill.active { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; box-shadow:0 4px 0 #873e03; }
    .kl-rw-subtabs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px; padding-bottom:8px; border-bottom:2px solid rgba(9,13,31,.45); }
    .kl-rw-btn { appearance:none; display:inline-flex; align-items:center; gap:5px; border:3px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; font-family:var(--sc-font,system-ui); font-size:0.8rem; text-transform:uppercase; padding:7px 12px; border-radius:11px; cursor:pointer; box-shadow:0 4px 0 #090d1f; }
    .kl-rw-btn-gold { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; box-shadow:0 4px 0 #873e03; }
    .kl-rw-cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(122px,1fr)); gap:10px; }
    .kl-ccard { position:relative; overflow:hidden; background:#0f172a; border:4px solid #090d1f; border-radius:10px; padding:0; text-align:center; display:flex; flex-direction:column; box-shadow:0 5px 0 #090d1f; }
    .kl-ccard.locked { opacity:.62; }
    .kl-ccard-top { height:20px; background:#1b0b2e; border-bottom:2.5px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.58rem; display:flex; align-items:center; justify-content:center; color:#ffe866; }
    .kl-ccard-art { position:relative; height:76px; display:flex; align-items:center; justify-content:center; font-size:2.45rem; }
    .kl-ccard-art::after { content:''; position:absolute; top:0; left:0; right:0; height:32%; background:rgba(255,255,255,.22); pointer-events:none; }
    .kl-ccard.locked .kl-ccard-art { background:#1e293b !important; filter:grayscale(1); }
    .kl-ccard-foot { background:#0b1433; border-top:2.5px solid #090d1f; padding:5px 4px; font-family:var(--sc-font,system-ui); font-size:0.66rem; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .kl-ccard.rar-legendary.own::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 25%,rgba(255,255,255,.38) 50%,transparent 75%); background-size:220% 100%; animation:klHolo 2.4s linear infinite; pointer-events:none; }
    @keyframes klHolo { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }
    .kl-rw-road { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,195px),1fr)); gap:9px; }
    .kl-rw-mile { background:#0f1b45; border:3px solid #090d1f; border-radius:14px; padding:11px; display:flex; flex-direction:column; gap:6px; box-shadow:0 4px 0 #090d1f; }
    .kl-rw-mile.ready { border-color:#ffe84d; background:linear-gradient(180deg,#8c5a08,#3b250a); }
    .kl-rw-mile.done { opacity:.76; }
    .kl-rw-album { display:grid; grid-template-columns:repeat(auto-fill,minmax(78px,1fr)); gap:8px; }
    .kl-rw-stk { position:relative; overflow:hidden; background:linear-gradient(180deg,#22c55e,#116638); border:3px solid #090d1f; border-radius:12px; padding:8px 4px; display:flex; flex-direction:column; align-items:center; gap:2px; box-shadow:0 4px 0 #090d1f; }
    .kl-rw-stk.holo { background:linear-gradient(135deg,#a821c4,#1d64e8,#f59e0b); }
    .kl-bdg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(122px,1fr)); gap:8px; }
    .kl-bdg { background:#0c1536; border:3px solid #090d1f; border-radius:12px; padding:8px 6px; text-align:center; opacity:.5; }
    .kl-bdg.earned { opacity:1; background:linear-gradient(180deg,#7c4dff,#312e81); box-shadow:0 4px 0 #090d1f; }
    .kl-pc-wrap { background:#0c1536; border:3px solid #090d1f; border-radius:14px; padding:12px; }
    .kl-pc-head { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; }
    .kl-pc-stage { position:relative; width:100%; max-width:440px; margin:0 auto; border-radius:12px; overflow:hidden; border:3px solid #090d1f; aspect-ratio:360 / 210; }
    .kl-pc-grid { position:absolute; inset:0; display:grid; grid-template-columns:repeat(3,1fr); grid-template-rows:repeat(3,1fr); }
    .kl-pc-tile { display:flex; align-items:center; justify-content:center; font-size:1.5rem; background:#1b3378; border:1px solid rgba(255,224,71,.35); }
    .kl-pc-tile.open { opacity:0; border-color:transparent; }
    .kl-pc-done-pill { padding:4px 10px; border-radius:999px; background:#14532d; border:2px solid #090d1f; color:#bbf7d2; font-size:0.78rem; font-weight:900; }
    .kl-dip-bg { position:fixed; inset:0; z-index:10020; background:rgba(6,8,20,.9); display:flex; align-items:center; justify-content:center; padding:14px; }
    .kl-dip-card { width:100%; max-width:560px; max-height:92vh; overflow-y:auto; background:linear-gradient(155deg,#292466,#141a40); border:4px solid #ffe047; border-radius:22px; padding:22px 18px; text-align:center; color:#fff8e7; }
    .kl-dip-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:8px; margin:12px 0; }
    .kl-dip-box { background:#0c1433; border:2px solid #ffe047; border-radius:11px; padding:9px; display:flex; flex-direction:column; gap:2px; }
    .kl-dip-actions { display:flex; justify-content:center; gap:10px; margin-top:14px; flex-wrap:wrap; }
    .kl-pou-btn { appearance:none; border:2.5px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; font-family:var(--sc-font,system-ui); font-size:0.8rem; padding:7px 11px; border-radius:10px; cursor:pointer; box-shadow:0 3px 0 #090d1f; }
    .kl-pou-btn-gold { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; box-shadow:0 3px 0 #873e03; }
    .kl-pou-pill { appearance:none; padding:5px 10px; border-radius:9px; border:2px solid #090d1f; background:#0c1433; color:#dbe5ff; font-size:0.78rem; font-weight:900; }
    .kl-pou-row, .kl-rw-row { display:flex; flex-wrap:wrap; align-items:center; gap:7px; }
    @media print { body.kl-print-diploma > *:not(#kl-diploma-overlay) { display:none !important; } body.kl-print-diploma #kl-diploma-overlay { position:static !important; background:#fff !important; padding:0 !important; } body.kl-print-diploma #kl-diploma-card { background:#fffdf5 !important; color:#1c1304 !important; border:4px solid #c99228 !important; } body.kl-print-diploma .kl-dip-actions { display:none !important; } }
  `;
}

function applyRewardUnlock(pet, itemId) {
  const item = SHOP_ITEMS.find((x) => x.id === itemId); if (!item) return;
  if (!pet.ownedItems.includes(item.id)) pet.ownedItems.push(item.id);
  if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) pet.equipped[item.cat] = item.val;
}

export function renderRewardsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureRewardsStyles();
  let mainTab = callbacks.initialTab || 'tasks'; let colSub = 'cards';

  function render() {
    const pet = evaluateBadges(loadPetState()); const xp = getXpProgress(pet.xp);
    const rgStars = countModeStars(pet, 'dichoptic'); const plStars = countModeStars(pet, 'patch');
    const readyTasks = countAvailableMissionRewards(pet); const seaProg = getSeasonProgress(pet);
    const unclaimedLvls = LEVEL_MILESTONES.filter((m) => pet.level >= m.level && !pet.claimedLevelRewards.includes(m.level)).length;
    const pendingDrops = pet.pendingDrops?.length || 0; const shards = pet.dropShards || 0;
    const ownedCards = new Set(pet.cardsOwned || []); const earnedBadges = new Set(pet.badges || []);
    const album = Array.isArray(pet.stickerAlbum) ? [...pet.stickerAlbum].reverse() : [];
    const pcTiles = pet.puzzlePostcard?.tiles || 0; const cup = pet.familyCup || { lenaWins: 0, parentWins: 0 };
    const rgEye = getLatestEyeTestSummary(pet, 'dichoptic'); const patchEye = getLatestEyeTestSummary(pet, 'patch');

    let bodyHtml = '';
    if (mainTab === 'tasks') bodyHtml = `${buildWeeklyCalendarCardHtml(pet, { compact: true })}<div id="kl-rw-missions-host"></div>`;
    else if (mainTab === 'season') bodyHtml = '<div id="kl-rw-season-host"></div>';
    else if (mainTab === 'collection') {
      const subNav = `<div class="kl-rw-subtabs"><button type="button" class="kl-rw-pill ${colSub === 'cards' ? 'active' : ''}" data-csub="cards">${brawlIcon('card', 16)} Karty (${ownedCards.size}/${COLLECTIBLE_CARDS.length})</button><button type="button" class="kl-rw-pill ${colSub === 'postcard' ? 'active' : ''}" data-csub="postcard">🧩 Pocztówka (${pcTiles}/9)</button><button type="button" class="kl-rw-pill ${colSub === 'stickers' ? 'active' : ''}" data-csub="stickers">📒 Klaser (${album.length})</button><button type="button" class="kl-rw-pill ${colSub === 'badges' ? 'active' : ''}" data-csub="badges">${brawlIcon('trophy', 16)} Odznaki (${earnedBadges.size}/${BADGES_CATALOG.length})</button></div>`;
      if (colSub === 'cards') {
        bodyHtml = `${subNav}<div class="kl-rw-cards">${COLLECTIBLE_CARDS.map((c) => {
          const has = ownedCards.has(c.id);
          return `<div class="kl-ccard rar-${c.rarity} ${has ? 'own' : 'locked'}"><div class="kl-ccard-top">${RARITY_LABELS[c.rarity]}</div><div class="kl-ccard-art sc-rar-${c.rarity}">${has ? c.ico : '?'}</div><div class="kl-ccard-foot">${has ? escapeHtml(c.name) : 'NIEODKRYTA'}</div></div>`;
        }).join('')}</div>`;
      } else if (colSub === 'postcard') bodyHtml = `${subNav}${buildPostcardTabHtml(pet)}`;
      else if (colSub === 'stickers') bodyHtml = `${subNav}${album.length ? `<div class="kl-rw-album">${album.map((st) => `<div class="kl-rw-stk ${st.holo ? 'holo' : ''}"><div style="font-size:1.5rem;">${escapeHtml(st.ico)}</div><div style="font-size:0.72rem;font-weight:900;">${escapeHtml(formatShortDate(st.date))}</div><div style="font-size:0.64rem;">${st.holo ? '★ HOLO' : (st.mode === 'patch' ? 'TAŚMA' : 'R/G')}</div></div>`).join('')}</div>` : '<p style="color:#dbe7ff;font-weight:800;">Zdobądź pierwszą naklejkę kończąc rundę gry!</p>'}`;
      else bodyHtml = `${subNav}<div class="kl-bdg-grid">${BADGES_CATALOG.map((b) => `<div class="kl-bdg ${earnedBadges.has(b.id) ? 'earned' : ''}"><div style="font-size:1.45rem;">${b.ico}</div><div style="font-size:0.74rem;font-weight:900;color:#fff4d8;margin-top:2px;">${escapeHtml(b.name)}</div><div style="font-size:0.66rem;color:#cfe0ff;margin-top:2px;">${escapeHtml(b.desc)}</div></div>`).join('')}</div>`;
    } else if (mainTab === 'road') {
      bodyHtml = `<p style="margin:0 0 9px;font-family:var(--sc-font,system-ui);font-size:0.9rem;color:#ffe84d;">POZIOM ${xp.level} / 50 (${pet.xp} XP) • ${escapeHtml(getMasterTitle(xp.level))}</p><div class="kl-rw-road">${LEVEL_MILESTONES.map((m) => { const reached = pet.level >= m.level; const claimed = pet.claimedLevelRewards.includes(m.level); return `<div class="kl-rw-mile ${claimed ? 'done' : (reached ? 'ready' : '')}"><strong style="font-family:var(--sc-font,system-ui);color:#ffe84d;">POZIOM ${m.level}</strong><span style="font-size:0.82rem;color:#eef6ff;font-weight:800;">${escapeHtml(m.title)}</span><div style="margin-top:auto;">${claimed ? '<span style="font-size:0.78rem;color:#6ff2a6;font-weight:900;">✓ Odebrano</span>' : (reached ? `<button type="button" class="kl-rw-btn kl-rw-btn-gold" data-claim-lvl="${m.level}">ODBIERZ!</button>` : `<span style="font-size:0.76rem;color:#9eb0d8;font-weight:800;">Jeszcze ${m.level - pet.level} poz.</span>`)}</div></div>`; }).join('')}</div>`;
    } else {
      const renderHist = (arr) => arr.length ? arr.map((h) => `<div style="display:flex;justify-content:space-between;background:#0c1433;border:2px solid #090d1f;border-radius:10px;padding:7px 10px;font-size:0.8rem;font-weight:800;"><span>📅 ${escapeHtml(h.date)}</span><strong style="color:#ffe84d;">${h.minMm} mm</strong><span style="color:#6ff2a6;">${h.correct}/${h.total}</span></div>`).join('') : '<div style="font-size:0.8rem;color:#cbd8f5;">Brak zapisanych testów.</div>';
      const rivalRows = Object.entries(pet.familyRivals || {}).map(([nm, r]) => `<span class="kl-pou-pill">${escapeHtml(nm)}: ${r.lena}:${r.rival}</span>`).join('');
      bodyHtml = `<div style="background:linear-gradient(135deg,#8d21b8,#1d3b91);border:3px solid #090d1f;border-radius:15px;padding:12px 14px;margin-bottom:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 0 #090d1f;"><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;"><strong style="color:#ffe84d;font-size:0.96rem;">🏆 Puchar Rodziny: Lena ${cup.lenaWins} : ${cup.parentWins} Rodzina</strong><button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-rw-diploma2">${brawlIcon('crown', 17)} Dyplom</button></div>${rivalRows ? `<div class="kl-pou-row">${rivalRows}</div>` : ''}</div><div class="kl-rw-row" style="margin-bottom:10px;"><button type="button" class="kl-rw-btn kl-rw-btn-gold" data-run-et="dichoptic">${brawlIcon('glasses', 18)} Test 20s (R/G)</button><button type="button" class="kl-rw-btn" data-run-et="patch">${brawlIcon('patch', 18)} Test 20s (Taśma)</button></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;"><div style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:0.84rem;color:#ffe84d;">Historia (R/G):</strong>${renderHist(rgEye.history)}</div><div style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:0.84rem;color:#93e5ff;">Historia (Taśma):</strong>${renderHist(patchEye.history)}</div></div>`;
    }

    container.innerHTML = `
      <div class="kl-rw-wrap">
        <section class="kl-rw-hero">
          <div><div style="display:inline-flex;align-items:center;gap:6px;font-family:var(--sc-font,system-ui);font-size:0.94rem;color:#ffe84d;text-shadow:0 2px 0 #090d1f;">${brawlIcon('drop', 20)} ODŁAMKI 3D DROPU: ${shards}/${DROP_SHARDS_NEEDED}</div><div class="kl-rw-shbar">${Array.from({ length: DROP_SHARDS_NEEDED }, (_, i) => `<span class="kl-rw-sh ${i < shards ? 'on' : ''}">★</span>`).join('')}</div></div>
          <div class="kl-rw-row">
            <span style="display:inline-flex;align-items:center;gap:5px;font-family:var(--sc-font,system-ui);color:#ffe84d;font-size:0.88rem;">${brawlIcon('coin', 18)} ${pet.coins || 0}</span>
            <span style="display:inline-flex;align-items:center;gap:5px;font-family:var(--sc-font,system-ui);color:#6ee7b7;font-size:0.88rem;">${brawlIcon('gem', 18)} ${pet.emeralds}</span>
            <span style="font-family:var(--sc-font,system-ui);color:#e2e8f0;font-size:0.84rem;">🔥 ${pet.streakDays}d &bull; ❄️×${pet.streakFreezes || 0}</span>
            ${pendingDrops > 0 ? `<button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-rw-open-drop">${brawlIcon('drop', 18)} DROP ×${pendingDrops}!</button>` : ''}
            <button type="button" class="kl-rw-btn" id="kl-rw-pcard">${brawlIcon('card', 17)} Karta</button>
            <button type="button" class="kl-rw-btn" id="kl-rw-diploma">${brawlIcon('crown', 17)} Dyplom</button>
          </div>
        </section>
        <section class="kl-rw-card">
          <div class="kl-rw-tabs">
            <button type="button" class="kl-rw-pill ${mainTab === 'tasks' ? 'active' : ''}" data-mtab="tasks">${brawlIcon('quests', 16)} Misje ${readyTasks > 0 ? `(${readyTasks})` : ''}</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'season' ? 'active' : ''}" data-mtab="season">${brawlIcon('ticket', 16)} Karnet ${seaProg.unclaimedCount > 0 ? `(${seaProg.unclaimedCount})` : ''}</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'collection' ? 'active' : ''}" data-mtab="collection">${brawlIcon('card', 16)} Kolekcja (${ownedCards.size}/${COLLECTIBLE_CARDS.length})</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'road' ? 'active' : ''}" data-mtab="road">${brawlIcon('trophy', 16)} Ścieżka ${unclaimedLvls > 0 ? `(${unclaimedLvls})` : ''}</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'cup' ? 'active' : ''}" data-mtab="cup">${brawlIcon('friends', 16)} Test & Puchar</button>
          </div>
          ${bodyHtml}
        </section>
      </div>`;

    const openDip = () => { hapticTap(); openRoyalDiplomaModal(pet, { rgStars, plStars, masterTitle: getMasterTitle(xp.level) }); };
    container.querySelector('#kl-rw-diploma')?.addEventListener('click', openDip);
    container.querySelector('#kl-rw-diploma2')?.addEventListener('click', openDip);
    container.querySelector('#kl-rw-pcard')?.addEventListener('click', () => { hapticTap(); openPlayerCardEditor({ onSaved: () => { callbacks.onStateChanged?.(); render(); } }); });
    container.querySelector('#kl-rw-open-drop')?.addEventListener('click', () => { hapticTap(); openStarDropModal({ onComplete: () => { callbacks.onStateChanged?.(); render(); } }); });
    container.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => { hapticTap(); mainTab = b.dataset.mtab; render(); }));
    container.querySelectorAll('[data-csub]').forEach((b) => b.addEventListener('click', () => { hapticTap(); colSub = b.dataset.csub; render(); }));
    if (mainTab === 'tasks') { bindWeeklyCalendarCard(container, { onClaimed: () => { callbacks.onStateChanged?.(); render(); } }); renderMissionsSection(container.querySelector('#kl-rw-missions-host'), { onRewardClaimed: () => { callbacks.onStateChanged?.(); render(); } }); }
    else if (mainTab === 'season') renderSeasonPassSection(container.querySelector('#kl-rw-season-host'), { onClaimed: () => { callbacks.onStateChanged?.(); render(); } });
    container.querySelector('#kl-rw-claim-pc')?.addEventListener('click', () => { const res = claimPuzzlePostcard(); if (!res) return; hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {}); openRewardRevealModal({ title: 'UKOŃCZONO POCZTÓWKĘ!', icon: '🖼️', lines: ['⭐ +3 Odłamki do 3D Dropu!', '💎 +30 Emeraldów', '🪙 +90 Monet', '✨ +25 XP'], shardsAfter: res.shardsRes?.shardsAfter ?? res.pet.dropShards, dropReady: (res.shardsRes?.dropsForged || 0) > 0, onClose: () => { callbacks.onStateChanged?.(); render(); } }); });
    container.querySelectorAll('[data-claim-lvl]').forEach((b) => b.addEventListener('click', () => {
      const m = LEVEL_MILESTONES.find((x) => x.level === Number(b.dataset.claimLvl)); if (!m) return;
      const p = loadPetState(); if (p.level < m.level || p.claimedLevelRewards.includes(m.level)) return;
      p.claimedLevelRewards.push(m.level); p.emeralds += m.emeralds;
      if (m.coins) p.coins = (p.coins || 0) + m.coins;
      if (m.unlockItem) applyRewardUnlock(p, m.unlockItem);
      savePetState(p, true);
      const addCnt = m.grantDrop ? DROP_SHARDS_NEEDED : (m.shards || 0);
      const sh = addCnt > 0 ? addDropShards(addCnt, { level: Math.min(10, Math.max(5, Math.floor(m.level / 2))), stars: 3 }) : { shardsAfter: p.dropShards, dropsForged: 0 };
      if (isCloudConfigured()) syncPetState().catch(() => {});
      const lines = [`💎 +${m.emeralds} Emeraldów`];
      if (m.coins) lines.push(`🪙 +${m.coins} Monet`);
      if (m.grantDrop) lines.unshift('🌟 WYKUTO 3D GWIEZDNY DROP!');
      else if (m.shards) lines.unshift(`⭐ +${m.shards} Odłamki do 3D Dropu!`);
      if (m.unlockItem) lines.unshift('👑 Odblokowano skarb z Szafy!');
      openRewardRevealModal({ title: `NAGRODA POZIOMU ${m.level}!`, icon: '🏆', lines, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0, onClose: () => { callbacks.onStateChanged?.(); render(); } });
    }));
    container.querySelectorAll('[data-run-et]').forEach((b) => b.addEventListener('click', () => { hapticTap(); openWeeklyEyeTestModal({ initialMode: b.dataset.runEt, onComplete: () => { callbacks.onStateChanged?.(); render(); } }); }));
    staggerCards(container, '.kl-ccard, .kl-sea-tier, .kl-rw-mile');
  }
  render(); return () => {};
}
