/**
 * Królestwo Leny v9.0 — Zakładka „🎁 Nagrody” (Zadania, 🎟️ Karnet Sezonu, 🃏 24 Karty HOLO, Ścieżka & Karta Bohaterki)
 * Krok 5 | Pełny porządek + animowane kaskadowe wjeżdżanie kart + 3D Dropy
 */

import {
  loadPetState, savePetState, getXpProgress, getGameStars, getWeekdayIndexMon0,
  claimWeeklyStickerChest, claimPuzzlePostcard, addDropShards,
  WEEK_STICKERS, DROP_SHARDS_NEEDED
} from './storage.js';
import {
  renderMissionsSection, countAvailableMissionRewards, evaluateBadges, BADGES_CATALOG
} from './missions.js';
import { LEVEL_MILESTONES, SHOP_ITEMS, getMasterTitle } from './pou.js';
import { COLLECTIBLE_CARDS, openStarDropModal, openRewardRevealModal } from './drops.js';
import { getSeasonProgress, renderSeasonPassSection } from './season.js';
import { openPlayerCardEditor } from './playercard.js';
import { openWeeklyEyeTestModal, getLatestEyeTestSummary } from './eyetest.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { ISLANDS, getGamesByIsland } from '../games/registry.js';
import { hapticTap, hapticChest } from './haptics.js';
import { buildPostcardTabHtml, openRoyalDiplomaModal } from './rewards_extra.js';
import { staggerCards } from './ui_juice.js';

const WEEK_DAY_LABELS = Object.freeze(['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nd']);
const RARITY_LABELS = Object.freeze({ common: 'Zwykła', rare: 'Rzadka', epic: 'Epicka', legendary: '✨ HOLO' });

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function formatShortDate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? `${m[3]}.${m[2]}` : String(d || ''); }
function countModeStars(pet, mode) {
  return ISLANDS.filter((i) => i.mode === mode).reduce((sum, isl) => sum + getGamesByIsland(isl.id).reduce((s, g) => s + getGameStars(pet, g.id).total, 0), 0);
}

function ensureWeeklyCalendarStyles() {
  if (document.getElementById('kl-wcal-styles')) return;
  const style = document.createElement('style'); style.id = 'kl-wcal-styles';
  style.textContent = `
    .kl-wcal-card { width:100%; box-sizing:border-box; background:linear-gradient(155deg,#253573,#152047); border:2.5px solid #12172c; border-radius:18px; padding:12px 14px; display:flex; flex-direction:column; gap:8px; box-shadow:0 5px 0 #0d1226; }
    .kl-wcal-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-wcal-title { font-size:0.94rem; font-weight:900; color:#ffe680; }
    .kl-wcal-pill { font-size:0.75rem; font-weight:900; color:#fff2b8; background:#141d42; border:2px solid #ffd84d; border-radius:999px; padding:2px 9px; white-space:nowrap; }
    .kl-wcal-days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px; width:100%; }
    .kl-wcal-day { background:#111938; border:2px solid #1a244f; border-radius:12px; padding:5px 2px; display:flex; flex-direction:column; align-items:center; gap:2px; }
    .kl-wcal-day.today { border-color:#ffe047; }
    .kl-wcal-day.done { background:linear-gradient(160deg,#1d6346,#123045); border-color:#68f0a4; }
    .kl-wcal-circle { width:28px; height:28px; border-radius:999px; display:flex; align-items:center; justify-content:center; font-size:1rem; background:rgba(255,255,255,.08); }
    .kl-wcal-lbl { font-size:0.69rem; font-weight:900; color:#b8c7ea; }
    .kl-wcal-claim { appearance:none; width:100%; border:2.5px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-weight:900; font-size:0.9rem; padding:9px 14px; border-radius:13px; cursor:pointer; box-shadow:0 4px 0 #874104; }
    .kl-wcal-claimed { font-size:0.8rem; font-weight:900; color:#96f4b8; }
    .kl-wcal-foot { display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; font-size:0.78rem; color:#d2def7; }
  `;
  document.head.appendChild(style);
}

export function buildWeeklyCalendarCardHtml(pet = loadPetState(), opts = {}) {
  ensureWeeklyCalendarStyles();
  const cal = pet?.weeklyCalendar || { days: [], chestClaimed: false };
  const daysSet = new Set(Array.isArray(cal.days) ? cal.days : []);
  const todayIdx = getWeekdayIndexMon0(); const count = daysSet.size;
  const canClaim = count >= 5 && !cal.chestClaimed;
  const daysHtml = WEEK_DAY_LABELS.map((lbl, idx) => {
    const done = daysSet.has(idx); const isToday = idx === todayIdx;
    const icon = done ? WEEK_STICKERS[idx] : (idx === 6 ? '👑' : (isToday ? '🎯' : '○'));
    return `<div class="kl-wcal-day ${done ? 'done' : ''} ${isToday ? 'today' : ''}"><div class="kl-wcal-circle">${icon}</div><div class="kl-wcal-lbl">${lbl}</div></div>`;
  }).join('');
  const foot = cal.chestClaimed
    ? `<div class="kl-wcal-claimed">👑 Królewska Nagroda Tygodnia odebrana!</div>`
    : (canClaim ? '<button type="button" class="kl-wcal-claim" data-claim-weekly-chest="1">👑 Odbierz Nagrodę Tygodnia! (🌟 3D Drop + 45 💎)</button>'
      : `<div class="kl-wcal-foot"><span>1 runda dziennie = 1 naklejka!</span><span>Do 👑 3D Dropu: <strong>jeszcze ${5 - count}</strong></span></div>`);
  return `<section class="kl-wcal-card ${opts.compact ? 'compact' : ''}"><div class="kl-wcal-head"><span class="kl-wcal-title">📅 Kalendarz Tygodnia</span><span class="kl-wcal-pill">${count}/5 do 👑 3D Dropu</span></div><div class="kl-wcal-days">${daysHtml}</div>${foot}</section>`;
}

export function bindWeeklyCalendarCard(container, opts = {}) {
  if (!container) return;
  container.querySelectorAll('[data-claim-weekly-chest]').forEach((btn) => btn.addEventListener('click', () => {
    const updated = claimWeeklyStickerChest(); if (!updated) return;
    hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
    openRewardRevealModal({
      title: 'KRÓLEWSKA NAGRODA TYGODNIA!', icon: '👑',
      lines: ['🌟 +1 Pełny 3D Gwiezdny Drop!', '💎 +45 Szmaragdów', '🧁 +1 Tęczowa Babeczka'],
      shardsAfter: updated.dropShards, dropReady: true,
      onClose: () => opts.onClaimed?.(updated)
    });
  }));
}

function ensureRewardsStyles() {
  ensureWeeklyCalendarStyles();
  if (document.getElementById('kl-rw-styles')) return;
  const style = document.createElement('style'); style.id = 'kl-rw-styles';
  style.textContent = `
    .kl-rw-wrap { display:flex; flex-direction:column; gap:12px; width:100%; max-width:1020px; margin:0 auto; padding:2px 0 28px; color:#f8f5ec; box-sizing:border-box; }
    .kl-rw-hero { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; background:linear-gradient(155deg,#253573,#152047); border:2.5px solid #12172c; border-radius:20px; padding:12px 15px; box-shadow:0 6px 0 #0d1226; }
    .kl-rw-shbar { display:flex; align-items:center; gap:5px; margin-top:4px; }
    .kl-rw-sh { width:22px; height:22px; border-radius:6px; border:2px solid #12172c; background:#111938; display:flex; align-items:center; justify-content:center; font-size:0.78rem; color:#6b7aa3; }
    .kl-rw-sh.on { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; }
    .kl-rw-card { background:linear-gradient(155deg,#253573,#152047); border:2.5px solid #12172c; border-radius:20px; padding:14px; box-shadow:0 6px 0 #0d1226; }
    .kl-rw-tabs { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:10px; }
    .kl-rw-pill { appearance:none; padding:8px 12px; border-radius:12px; border:2px solid #12172c; background:linear-gradient(180deg,#304282,#1d2959); color:#e4ecff; font-size:0.82rem; font-weight:900; cursor:pointer; box-shadow:0 3px 0 #0e1326; transform:skewX(-4deg); }
    .kl-rw-pill.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-rw-subtabs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px; padding-bottom:8px; border-bottom:1.5px solid rgba(255,255,255,.1); }
    .kl-rw-btn { appearance:none; border:2.5px solid #12172c; background:linear-gradient(180deg,#3b519e,#22316b); color:#fff9ea; font-weight:900; font-size:0.82rem; padding:7px 12px; border-radius:12px; cursor:pointer; box-shadow:0 4px 0 #0e1326; }
    .kl-rw-btn-gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 4px 0 #874104; }
    .kl-rw-cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(108px,1fr)); gap:9px; }
    .kl-ccard { position:relative; overflow:hidden; background:#121b3d; border:2.5px solid #2b386b; border-radius:14px; padding:10px 6px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:3px; }
    .kl-ccard.locked { opacity:.55; background:#0d1430; border-style:dashed; }
    .kl-ccard.rar-common.own { border-color:#4ade80; }
    .kl-ccard.rar-rare.own { border-color:#60a5fa; background:linear-gradient(160deg,#1a3b73,#121c42); }
    .kl-ccard.rar-epic.own { border-color:#c084fc; background:linear-gradient(160deg,#482278,#161c45); }
    .kl-ccard.rar-legendary.own { border-color:#ffe047; background:linear-gradient(135deg,#993cb0,#296bb8,#ebaa28); box-shadow:0 0 14px rgba(255,215,120,.45); }
    .kl-ccard.rar-legendary.own::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 25%,rgba(255,255,255,.38) 50%,transparent 75%); background-size:220% 100%; animation:klHolo 2.5s linear infinite; pointer-events:none; }
    @keyframes klHolo { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }
    .kl-rw-road { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,195px),1fr)); gap:9px; }
    .kl-rw-mile { background:#121b3d; border:2px solid #1b2754; border-radius:14px; padding:11px; display:flex; flex-direction:column; gap:6px; }
    .kl-rw-mile.ready { border-color:#ffe047; background:linear-gradient(155deg,#523e16,#1b244d); }
    .kl-rw-mile.done { border-color:rgba(102,224,158,.45); opacity:.82; }
    .kl-rw-album { display:grid; grid-template-columns:repeat(auto-fill,minmax(78px,1fr)); gap:8px; }
    .kl-rw-stk { position:relative; overflow:hidden; background:linear-gradient(160deg,#204f47,#122242); border:2px solid #5ee89b; border-radius:13px; padding:8px 4px; display:flex; flex-direction:column; align-items:center; gap:2px; }
    .kl-rw-stk.holo { border-color:#ffe047; background:linear-gradient(135deg,#993cb0,#296bb8,#ebaa28); }
    .kl-bdg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(122px,1fr)); gap:8px; }
    .kl-bdg { background:#111938; border:2px solid #1d2957; border-radius:13px; padding:8px 6px; text-align:center; opacity:.48; }
    .kl-bdg.earned { opacity:1; border-color:#ffe047; background:linear-gradient(160deg,#473818,#162047); }
    .kl-pc-wrap { background:#111938; border:2px solid #ffd84d; border-radius:16px; padding:12px; }
    .kl-pc-head { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; }
    .kl-pc-stage { position:relative; width:100%; max-width:440px; margin:0 auto; border-radius:14px; overflow:hidden; border:2.5px solid #12172c; aspect-ratio:360 / 210; }
    .kl-pc-grid { position:absolute; inset:0; display:grid; grid-template-columns:repeat(3,1fr); grid-template-rows:repeat(3,1fr); }
    .kl-pc-tile { display:flex; align-items:center; justify-content:center; font-size:1.5rem; background:linear-gradient(145deg,#253573,#152047); border:1px solid rgba(255,216,77,.35); }
    .kl-pc-tile.open { opacity:0; border-color:transparent; }
    .kl-pc-done-pill { padding:4px 10px; border-radius:999px; background:rgba(104,224,158,.2); border:1.5px solid #68f0a4; color:#bbf7d2; font-size:0.78rem; font-weight:900; }
    .kl-dip-bg { position:fixed; inset:0; z-index:10020; background:rgba(6,8,20,.88); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:14px; }
    .kl-dip-card { width:100%; max-width:560px; max-height:92vh; overflow-y:auto; background:linear-gradient(155deg,#292466,#141a40); border:3.5px solid #ffe047; border-radius:24px; padding:22px 18px; text-align:center; color:#fff8e7; }
    .kl-dip-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:8px; margin:12px 0; }
    .kl-dip-box { background:rgba(255,255,255,.09); border:1.5px solid rgba(255,224,71,.42); border-radius:12px; padding:9px; display:flex; flex-direction:column; gap:2px; }
    .kl-dip-actions { display:flex; justify-content:center; gap:10px; margin-top:14px; flex-wrap:wrap; }
    .kl-pou-btn { appearance:none; border:2px solid #12172c; background:linear-gradient(180deg,#3b519e,#22316b); color:#fff9ea; font-weight:900; font-size:0.82rem; padding:7px 11px; border-radius:11px; cursor:pointer; box-shadow:0 3px 0 #0e1326; }
    .kl-pou-btn-gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-pou-pill { appearance:none; padding:5px 10px; border-radius:999px; border:2px solid #12172c; background:#19234a; color:#dbe5ff; font-size:0.78rem; font-weight:800; }
    .kl-pou-row, .kl-rw-row { display:flex; flex-wrap:wrap; align-items:center; gap:7px; }
    @media print {
      body.kl-print-diploma > *:not(#kl-diploma-overlay) { display:none !important; }
      body.kl-print-diploma #kl-diploma-overlay { position:static !important; background:#fff !important; padding:0 !important; }
      body.kl-print-diploma #kl-diploma-card { background:#fffdf5 !important; color:#1c1304 !important; border:4px solid #c99228 !important; }
      body.kl-print-diploma .kl-dip-actions { display:none !important; }
    }
  `;
  document.head.appendChild(style);
}

function applyRewardUnlock(pet, itemId) {
  const item = SHOP_ITEMS.find((x) => x.id === itemId); if (!item) return;
  if (!pet.ownedItems.includes(item.id)) pet.ownedItems.push(item.id);
  if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) pet.equipped[item.cat] = item.val;
}

export function renderRewardsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureRewardsStyles();
  let mainTab = callbacks.initialTab || 'tasks'; // 'tasks' | 'season' | 'collection' | 'road' | 'cup'
  let colSub = 'cards';

  function render() {
    const pet = evaluateBadges(loadPetState());
    const xp = getXpProgress(pet.xp);
    const rgStars = countModeStars(pet, 'dichoptic'); const plStars = countModeStars(pet, 'patch');
    const readyTasks = countAvailableMissionRewards(pet);
    const seaProg = getSeasonProgress(pet);
    const unclaimedLvls = LEVEL_MILESTONES.filter((m) => pet.level >= m.level && !pet.claimedLevelRewards.includes(m.level)).length;
    const pendingDrops = pet.pendingDrops?.length || 0;
    const shards = pet.dropShards || 0;
    const ownedCards = new Set(pet.cardsOwned || []);
    const earnedBadges = new Set(pet.badges || []);
    const album = Array.isArray(pet.stickerAlbum) ? [...pet.stickerAlbum].reverse() : [];
    const pcTiles = pet.puzzlePostcard?.tiles || 0;
    const cup = pet.familyCup || { lenaWins: 0, parentWins: 0 };
    const rgEye = getLatestEyeTestSummary(pet, 'dichoptic'); const patchEye = getLatestEyeTestSummary(pet, 'patch');

    let bodyHtml = '';
    if (mainTab === 'tasks') {
      bodyHtml = `${buildWeeklyCalendarCardHtml(pet, { compact: true })}<div id="kl-rw-missions-host"></div>`;
    } else if (mainTab === 'season') {
      bodyHtml = '<div id="kl-rw-season-host"></div>';
    } else if (mainTab === 'collection') {
      const subNav = `
        <div class="kl-rw-subtabs">
          <button type="button" class="kl-rw-pill ${colSub === 'cards' ? 'active' : ''}" data-csub="cards">🃏 Karty (${ownedCards.size}/${COLLECTIBLE_CARDS.length})</button>
          <button type="button" class="kl-rw-pill ${colSub === 'postcard' ? 'active' : ''}" data-csub="postcard">🧩 Pocztówka (${pcTiles}/9)</button>
          <button type="button" class="kl-rw-pill ${colSub === 'stickers' ? 'active' : ''}" data-csub="stickers">📒 Klaser (${album.length})</button>
          <button type="button" class="kl-rw-pill ${colSub === 'badges' ? 'active' : ''}" data-csub="badges">🏅 Odznaki (${earnedBadges.size}/${BADGES_CATALOG.length})</button>
        </div>`;

      if (colSub === 'cards') {
        bodyHtml = `${subNav}<p style="margin:0 0 9px;font-size:0.84rem;color:#c7d8f7;">Rzadkie Karty Kolekcjonerskie wypadają wyłącznie z <strong>3D Gwiezdnych Dropów</strong> — każda odblokowuje nowy Avatar!</p>
          <div class="kl-rw-cards">${COLLECTIBLE_CARDS.map((c) => {
            const has = ownedCards.has(c.id);
            return `<div class="kl-ccard rar-${c.rarity} ${has ? 'own' : 'locked'}"><div style="font-size:2rem;line-height:1.05;">${has ? c.ico : '❓'}</div><strong style="font-size:0.74rem;color:${has ? '#fff' : '#8596bf'};">${has ? escapeHtml(c.name) : 'Nieodkryta'}</strong><span style="font-size:0.64rem;font-weight:900;color:${c.rarity === 'legendary' ? '#ffe454' : (c.rarity === 'epic' ? '#d8a6ff' : (c.rarity === 'rare' ? '#8cc8ff' : '#86f2b2'))};">${RARITY_LABELS[c.rarity]}</span></div>`;
          }).join('')}</div>`;
      } else if (colSub === 'postcard') bodyHtml = `${subNav}${buildPostcardTabHtml(pet)}`;
      else if (colSub === 'stickers') bodyHtml = `${subNav}${album.length ? `<div class="kl-rw-album">${album.map((st) => `<div class="kl-rw-stk ${st.holo ? 'holo' : ''}"><div style="font-size:1.5rem;">${escapeHtml(st.ico)}</div><div style="font-size:0.72rem;font-weight:900;">${escapeHtml(formatShortDate(st.date))}</div><div style="font-size:0.64rem;">${st.holo ? '✨ HOLO' : (st.mode === 'patch' ? '🩹' : '👓')}</div></div>`).join('')}</div>` : '<p style="color:#b8c8ec;">Zdobądź pierwszą naklejkę kończąc rundę gry!</p>'}`;
      else bodyHtml = `${subNav}<div class="kl-bdg-grid">${BADGES_CATALOG.map((b) => `<div class="kl-bdg ${earnedBadges.has(b.id) ? 'earned' : ''}"><div style="font-size:1.45rem;">${b.ico}</div><div style="font-size:0.74rem;font-weight:900;color:#fff4d8;margin-top:2px;">${escapeHtml(b.name)}</div><div style="font-size:0.66rem;color:#b8c7ea;margin-top:2px;">${escapeHtml(b.desc)}</div></div>`).join('')}</div>`;
    } else if (mainTab === 'road') {
      bodyHtml = `
        <p style="margin:0 0 9px;font-size:0.84rem;color:#c7d8f7;">Poziom: <strong style="color:#ffe680;">${xp.level} / 50</strong> (${pet.xp} XP) • <strong>${escapeHtml(getMasterTitle(xp.level))}</strong></p>
        <div class="kl-rw-road">${LEVEL_MILESTONES.map((m) => {
          const reached = pet.level >= m.level; const claimed = pet.claimedLevelRewards.includes(m.level);
          return `<div class="kl-rw-mile ${claimed ? 'done' : (reached ? 'ready' : '')}"><strong style="color:#ffe680;">Poziom ${m.level}</strong><span style="font-size:0.82rem;color:#e6eeff;">${escapeHtml(m.title)}</span><div style="margin-top:auto;">${claimed ? '<span style="font-size:0.78rem;color:#8cf2ad;font-weight:900;">✓ Odebrano</span>' : (reached ? `<button type="button" class="kl-rw-btn kl-rw-btn-gold" data-claim-lvl="${m.level}">🎁 Odbierz!</button>` : `<span style="font-size:0.76rem;color:#9eb0d8;">🔒 Jeszcze ${m.level - pet.level} poz.</span>`)}</div></div>`;
        }).join('')}</div>`;
    } else {
      const renderHist = (arr) => arr.length ? arr.map((h) => `<div style="display:flex;justify-content:space-between;background:#111938;border:1.5px solid #1d2957;border-radius:10px;padding:7px 10px;font-size:0.8rem;"><span>📅 ${escapeHtml(h.date)}</span><strong style="color:#ffe680;">${h.minMm} mm</strong><span style="color:#9bf3b4;">${h.correct}/${h.total}</span></div>`).join('') : '<div style="font-size:0.8rem;color:#9eb0d8;">Brak zapisanych testów.</div>';
      const rivalRows = Object.entries(pet.familyRivals || {}).map(([nm, r]) => `<span class="kl-pou-pill">⚔️ ${escapeHtml(nm)}: ${r.lena}:${r.rival}</span>`).join('');
      bodyHtml = `
        <div style="background:linear-gradient(145deg,#5a2c82,#22316b);border:2px solid #12172c;border-radius:15px;padding:12px 14px;margin-bottom:12px;display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
            <div><strong style="color:#ffe680;font-size:0.96rem;">🏆 Puchar Rodziny (ten tydzień): Lena ${cup.lenaWins} : ${cup.parentWins} Rodzic</strong></div>
            <button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-rw-diploma2">👑 Królewski Dyplom</button>
          </div>
          ${rivalRows ? `<div class="kl-pou-row">${rivalRows}</div>` : ''}
        </div>
        <div class="kl-rw-row" style="margin-bottom:10px;">
          <button type="button" class="kl-rw-btn kl-rw-btn-gold" data-run-et="dichoptic">👓 Test 20s (R/G) ${rgEye.due ? '🎁' : '✓'}</button>
          <button type="button" class="kl-rw-btn" data-run-et="patch">🩹 Test 20s (Taśma) ${patchEye.due ? '🎁' : '✓'}</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;">
          <div style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:0.84rem;color:#ffe680;">👓 Historia (R/G):</strong>${renderHist(rgEye.history)}</div>
          <div style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:0.84rem;color:#a8d8ff;">🩹 Historia (Taśma):</strong>${renderHist(patchEye.history)}</div>
        </div>`;
    }

    container.innerHTML = `
      <div class="kl-rw-wrap">
        <section class="kl-rw-hero">
          <div>
            <div style="font-size:0.94rem;font-weight:900;color:#ffe680;">⭐ Odłamki do 3D Dropu: ${shards} / ${DROP_SHARDS_NEEDED}</div>
            <div class="kl-rw-shbar">${Array.from({ length: DROP_SHARDS_NEEDED }, (_, i) => `<span class="kl-rw-sh ${i < shards ? 'on' : ''}">★</span>`).join('')}</div>
          </div>
          <div class="kl-rw-row">
            <span style="font-weight:900;color:#ffe680;font-size:0.86rem;">💎 ${pet.emeralds} &bull; 🔥 ${pet.streakDays}d &bull; ❄️×${pet.streakFreezes || 0}</span>
            ${pendingDrops > 0 ? `<button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-rw-open-drop">🌟 3D Drop (×${pendingDrops})</button>` : ''}
            <button type="button" class="kl-rw-btn" id="kl-rw-pcard">🪪 Karta</button>
            <button type="button" class="kl-rw-btn" id="kl-rw-diploma">👑 Dyplom</button>
          </div>
        </section>

        <section class="kl-rw-card">
          <div class="kl-rw-tabs">
            <button type="button" class="kl-rw-pill ${mainTab === 'tasks' ? 'active' : ''}" data-mtab="tasks">🎯 Zadania ${readyTasks > 0 ? `(${readyTasks})` : ''}</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'season' ? 'active' : ''}" data-mtab="season">🎟️ Sezon ${seaProg.unclaimedCount > 0 ? `(${seaProg.unclaimedCount})` : ''}</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'collection' ? 'active' : ''}" data-mtab="collection">🃏 Kolekcja (${ownedCards.size}/${COLLECTIBLE_CARDS.length})</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'road' ? 'active' : ''}" data-mtab="road">🏆 Ścieżka ${unclaimedLvls > 0 ? `(${unclaimedLvls})` : ''}</button>
            <button type="button" class="kl-rw-pill ${mainTab === 'cup' ? 'active' : ''}" data-mtab="cup">👁️ Test & Puchar</button>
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

    if (mainTab === 'tasks') {
      bindWeeklyCalendarCard(container, { onClaimed: () => { callbacks.onStateChanged?.(); render(); } });
      renderMissionsSection(container.querySelector('#kl-rw-missions-host'), { onRewardClaimed: () => { callbacks.onStateChanged?.(); render(); } });
    } else if (mainTab === 'season') {
      renderSeasonPassSection(container.querySelector('#kl-rw-season-host'), { onClaimed: () => { callbacks.onStateChanged?.(); render(); } });
    }

    container.querySelector('#kl-rw-claim-pc')?.addEventListener('click', () => {
      const res = claimPuzzlePostcard(); if (!res) return;
      hapticChest(); if (isCloudConfigured()) syncPetState().catch(() => {});
      openRewardRevealModal({
        title: 'UKOŃCZONO POCZTÓWKĘ!', icon: '🖼️', lines: ['⭐ +3 Odłamki do 3D Dropu!', '💎 +35 Szmaragdów', '✨ +25 XP'],
        shardsAfter: res.shardsRes?.shardsAfter ?? res.pet.dropShards, dropReady: (res.shardsRes?.dropsForged || 0) > 0,
        onClose: () => { callbacks.onStateChanged?.(); render(); }
      });
    });
    container.querySelectorAll('[data-claim-lvl]').forEach((b) => b.addEventListener('click', () => {
      const m = LEVEL_MILESTONES.find((x) => x.level === Number(b.dataset.claimLvl)); if (!m) return;
      const p = loadPetState(); if (p.level < m.level || p.claimedLevelRewards.includes(m.level)) return;
      p.claimedLevelRewards.push(m.level); p.emeralds += m.emeralds;
      if (m.unlockItem) applyRewardUnlock(p, m.unlockItem);
      savePetState(p, true);
      const addCnt = m.grantDrop ? DROP_SHARDS_NEEDED : (m.shards || 0);
      const sh = addCnt > 0 ? addDropShards(addCnt, { level: Math.min(10, Math.max(5, Math.floor(m.level / 2))), stars: 3 }) : { shardsAfter: p.dropShards, dropsForged: 0 };
      if (isCloudConfigured()) syncPetState().catch(() => {});
      const lines = [`💎 +${m.emeralds} Szmaragdów`];
      if (m.grantDrop) lines.unshift('🌟 WYKUTO 3D GWIEZDNY DROP!');
      else if (m.shards) lines.unshift(`⭐ +${m.shards} Odłamki do 3D Dropu!`);
      if (m.unlockItem) lines.unshift('👑 Odblokowano skarb z Szafy!');
      openRewardRevealModal({ title: `NAGRODA POZIOMU ${m.level}!`, icon: '🏆', lines, shardsAfter: sh.shardsAfter, dropReady: sh.dropsForged > 0, onClose: () => { callbacks.onStateChanged?.(); render(); } });
    }));
    container.querySelectorAll('[data-run-et]').forEach((b) => b.addEventListener('click', () => {
      hapticTap(); openWeeklyEyeTestModal({ initialMode: b.dataset.runEt, onComplete: () => { callbacks.onStateChanged?.(); render(); } });
    }));

    staggerCards(container, '.kl-ccard, .kl-sea-tier, .kl-rw-mile');
  }

  render();
  return () => {};
}
