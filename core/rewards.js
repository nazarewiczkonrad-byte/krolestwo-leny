/**
 * Królestwo Leny v8.0 — Zakładka „🎁 Nagrody” w stylu Brawl Stars (Kalendarz, Dropy 3D, Klaser HOLO, Pocztówka, Puchar & Dyplom)
 * Krok 9 | Współpracuje z core/rewards_extra.js oraz core/drops.js
 */

import {
  loadPetState,
  savePetState,
  getXpProgress,
  getGameStars,
  getWeekdayIndexMon0,
  claimWeeklyStickerChest,
  claimPuzzlePostcard,
  WEEK_STICKERS
} from './storage.js';
import {
  renderMissionsSection,
  countAvailableMissionRewards,
  evaluateBadges
} from './missions.js';
import { LEVEL_MILESTONES, SHOP_ITEMS, getMasterTitle } from './pou.js';
import { openStarDropModal } from './drops.js';
import { openWeeklyEyeTestModal, getLatestEyeTestSummary } from './eyetest.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { ISLANDS, getGamesByIsland } from '../games/registry.js';
import { hapticTap, hapticChest } from './haptics.js';
import { buildPostcardTabHtml, openRoyalDiplomaModal } from './rewards_extra.js';

const WEEK_DAY_LABELS = Object.freeze(['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nd']);
const ALBUM_MILESTONES = Object.freeze([7, 14, 21, 30, 50]);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatShortDate(dateKey) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
  return m ? `${m[3]}.${m[2]}` : String(dateKey || '');
}

function countModeStars(pet, mode) {
  return ISLANDS.filter((i) => i.mode === mode)
    .reduce((sum, isl) => sum + getGamesByIsland(isl.id).reduce((s, g) => s + getGameStars(pet, g.id).total, 0), 0);
}

function ensureWeeklyCalendarStyles() {
  if (document.getElementById('kl-wcal-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-wcal-styles';
  style.textContent = `
    .kl-wcal-card { width:100%; box-sizing:border-box; background:linear-gradient(155deg,#253573,#152047); border:2.5px solid #12172c; border-radius:20px; padding:13px 15px; display:flex; flex-direction:column; gap:9px; box-shadow:0 6px 0 #0d1226, 0 12px 26px rgba(5,8,22,.4); }
    .kl-wcal-card.compact { padding:11px 13px; gap:7px; }
    .kl-wcal-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
    .kl-wcal-title { font-size:0.98rem; font-weight:900; color:#ffe680; text-shadow:0 1.5px 0 #11162a; }
    .kl-wcal-pill { font-size:0.78rem; font-weight:900; color:#fff2b8; background:#141d42; border:2px solid #ffd84d; border-radius:999px; padding:3px 10px; white-space:nowrap; }
    .kl-wcal-days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px; width:100%; }
    .kl-wcal-day { background:#111938; border:2px solid #1a244f; border-radius:13px; padding:6px 2px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; min-width:0; }
    .kl-wcal-day.today { border-color:#ffe047; box-shadow:0 0 12px rgba(255,224,71,.28); }
    .kl-wcal-day.done { background:linear-gradient(160deg,#1d6346,#123045); border-color:#68f0a4; }
    .kl-wcal-circle { width:30px; height:30px; border-radius:999px; display:flex; align-items:center; justify-content:center; font-size:1.05rem; background:rgba(255,255,255,.08); color:#8d9ec4; }
    .kl-wcal-day.done .kl-wcal-circle { background:linear-gradient(180deg,rgba(255,232,158,.32),rgba(246,206,114,.16)); color:#fff; }
    .kl-wcal-lbl { font-size:0.71rem; font-weight:900; color:#b8c7ea; white-space:nowrap; }
    .kl-wcal-day.today .kl-wcal-lbl { color:#ffe680; }
    .kl-wcal-day.done .kl-wcal-lbl { color:#baf7d2; }
    .kl-wcal-foot { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; font-size:0.81rem; color:#d2def7; }
    .kl-wcal-claim { appearance:none; width:100%; border:2.5px solid #12172c; background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; font-weight:900; font-size:0.92rem; padding:10px 14px; border-radius:14px; cursor:pointer; touch-action:manipulation; box-shadow:0 5px 0 #874104; }
    .kl-wcal-claim:active { transform:translateY(3px); box-shadow:0 2px 0 #874104; }
    .kl-wcal-claimed { font-size:0.82rem; font-weight:900; color:#96f4b8; }
    @media (max-width: 440px) { .kl-wcal-days { gap:4px; } .kl-wcal-circle { width:25px; height:25px; font-size:0.9rem; } .kl-wcal-lbl { font-size:0.65rem; } }
  `;
  document.head.appendChild(style);
}

export function buildWeeklyCalendarCardHtml(pet = loadPetState(), opts = {}) {
  ensureWeeklyCalendarStyles();
  const cal = pet?.weeklyCalendar || { days: [], chestClaimed: false };
  const daysSet = new Set(Array.isArray(cal.days) ? cal.days : []);
  const todayIdx = getWeekdayIndexMon0();
  const count = daysSet.size;
  const canClaim = count >= 5 && !cal.chestClaimed;
  const albumTotal = Array.isArray(pet?.stickerAlbum) ? pet.stickerAlbum.length : count;

  const daysHtml = WEEK_DAY_LABELS.map((lbl, idx) => {
    const done = daysSet.has(idx); const isToday = idx === todayIdx;
    const icon = done ? WEEK_STICKERS[idx] : (idx === 6 ? '👑' : (isToday ? '🎯' : '○'));
    return `<div class="kl-wcal-day ${done ? 'done' : ''} ${isToday ? 'today' : ''}"><div class="kl-wcal-circle">${icon}</div><div class="kl-wcal-lbl">${lbl}</div></div>`;
  }).join('');

  let footerHtml = '';
  if (cal.chestClaimed) footerHtml = `<div class="kl-wcal-claimed">👑 Królewska Nagroda Tygodnia odebrana! • W Klaserze: ${albumTotal} naklejek</div>`;
  else if (canClaim) footerHtml = '<button type="button" class="kl-wcal-claim" data-claim-weekly-chest="1">👑 Odbierz Królewską Nagrodę Tygodnia! (+80 💎, +60 XP, 2 Przysmaki)</button>';
  else {
    const left = 5 - count; const word = left === 1 ? 'naklejka' : (left <= 4 ? 'naklejki' : 'naklejek');
    footerHtml = `<div class="kl-wcal-foot"><span>📒 W Klaserze: <strong>${albumTotal}</strong> • 1 runda dziennie przykleja naklejkę!</span><span>Do 👑 Nagrody: <strong>jeszcze ${left} ${word}</strong></span></div>`;
  }

  return `
    <section class="kl-wcal-card ${opts.compact ? 'compact' : ''}">
      <div class="kl-wcal-head"><span class="kl-wcal-title">📅 Kalendarz Naklejek Tygodnia (Pon–Nd)</span><span class="kl-wcal-pill">${count >= 5 ? '👑' : '⭐'} ${count} / 5 do Nagrody (${count}/7 dni)</span></div>
      <div class="kl-wcal-days">${daysHtml}</div>
      ${footerHtml}
    </section>`;
}

export function bindWeeklyCalendarCard(container, opts = {}) {
  if (!container) return;
  container.querySelectorAll('[data-claim-weekly-chest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const updated = claimWeeklyStickerChest();
      if (!updated) return;
      hapticChest();
      if (isCloudConfigured()) syncPetState().catch(() => {});
      opts.onClaimed?.(updated);
    });
  });
}

function ensureRewardsStyles() {
  ensureWeeklyCalendarStyles();
  if (document.getElementById('kl-rw-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-rw-styles';
  style.textContent = `
    .kl-rw-wrap { display:flex; flex-direction:column; gap:13px; width:100%; max-width:1020px; min-width:0; margin:0 auto; padding:4px 0 28px; color:#f8f5ec; box-sizing:border-box; touch-action:manipulation; }
    .kl-rw-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,#253573,#152047); border:2.5px solid #12172c; border-radius:20px; padding:15px; box-shadow:0 6px 0 #0d1226, 0 12px 28px rgba(5,8,22,.42); }
    .kl-rw-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px; min-width:0; }
    .kl-rw-xpbar { width:100%; height:11px; border-radius:999px; background:rgba(0,0,0,.38); border:1.5px solid #11162a; overflow:hidden; margin:6px 0 10px; }
    .kl-rw-xpfill { height:100%; border-radius:999px; background:linear-gradient(90deg,#5ee89b,#ffe047); }
    .kl-rw-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr)); gap:8px; }
    .kl-rw-stat { background:#121b3d; border:2px solid #1b2754; border-radius:13px; padding:9px 10px; }
    .kl-rw-stat-k { font-size:0.73rem; color:#b8c7ea; font-weight:700; }
    .kl-rw-stat-v { font-size:1.02rem; font-weight:900; color:#ffe680; margin-top:2px; }
    .kl-rw-pill { appearance:none; padding:7px 12px; border-radius:12px; border:2px solid #12172c; background:linear-gradient(180deg,#304282,#1d2959); color:#e4ecff; font-size:0.82rem; font-weight:900; cursor:pointer; touch-action:manipulation; box-shadow:0 3px 0 #0e1326; transform:skewX(-4deg); }
    .kl-rw-pill.active { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-rw-btn { appearance:none; border:2.5px solid #12172c; background:linear-gradient(180deg,#3b519e,#22316b); color:#fff9ea; font-weight:900; font-size:0.85rem; padding:8px 14px; border-radius:13px; cursor:pointer; touch-action:manipulation; box-shadow:0 4px 0 #0e1326; }
    .kl-rw-btn-gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 4px 0 #874104; }
    .kl-rw-btn:active { transform:translateY(2px); box-shadow:0 2px 0 #0e1326; }
    .kl-rw-drop-bar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; background:linear-gradient(135deg,#66298f,#2a3a85); border:2.5px solid #12172c; border-radius:18px; padding:12px 15px; box-shadow:0 6px 0 #0d1226; }
    .kl-rw-road { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,205px),1fr)); gap:10px; margin-top:10px; }
    .kl-rw-mile { background:#121b3d; border:2px solid #1b2754; border-radius:15px; padding:12px; display:flex; flex-direction:column; gap:6px; }
    .kl-rw-mile.ready { border-color:#ffe047; background:linear-gradient(155deg,#523e16,#1b244d); }
    .kl-rw-mile.done { border-color:rgba(102,224,158,.5); opacity:.86; }
    .kl-rw-album { display:grid; grid-template-columns:repeat(auto-fill,minmax(78px,1fr)); gap:8px; margin-top:10px; }
    .kl-rw-stk { position:relative; overflow:hidden; background:linear-gradient(160deg,#204f47,#122242); border:2px solid #5ee89b; border-radius:14px; padding:9px 4px; display:flex; flex-direction:column; align-items:center; gap:3px; text-align:center; }
    .kl-rw-stk.holo { border-color:#ffe047; background:linear-gradient(135deg,#993cb0,#296bb8,#ebaa28); box-shadow:0 0 14px rgba(255,215,120,.45); }
    .kl-rw-stk.holo::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 25%,rgba(255,255,255,.38) 50%,transparent 75%); background-size:220% 100%; animation:klHolo 2.6s linear infinite; pointer-events:none; }
    @keyframes klHolo { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }
    .kl-rw-stk.locked { background:#101734; border-color:rgba(255,255,255,.14); opacity:.58; }
    .kl-rw-stk-ico { font-size:1.55rem; line-height:1.1; }
    .kl-rw-stk-dt { font-size:0.72rem; font-weight:900; color:#dce7ff; }
    .kl-pc-wrap { background:#111938; border:2px solid #ffd84d; border-radius:16px; padding:12px; }
    .kl-pc-head { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; }
    .kl-pc-stage { position:relative; width:100%; max-width:440px; margin:0 auto; border-radius:14px; overflow:hidden; border:2.5px solid #12172c; aspect-ratio:360 / 210; }
    .kl-pc-grid { position:absolute; inset:0; display:grid; grid-template-columns:repeat(3,1fr); grid-template-rows:repeat(3,1fr); }
    .kl-pc-tile { display:flex; align-items:center; justify-content:center; font-size:1.5rem; background:linear-gradient(145deg,#253573,#152047); border:1px solid rgba(255,216,77,.35); transition:opacity .35s; }
    .kl-pc-tile.open { opacity:0; border-color:transparent; }
    .kl-pc-done-pill { padding:4px 10px; border-radius:999px; background:rgba(104,224,158,.2); border:1.5px solid #68f0a4; color:#bbf7d2; font-size:0.78rem; font-weight:900; }
    .kl-cup-bar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; background:linear-gradient(145deg,#5a2c82,#22316b); border:2.5px solid #12172c; border-radius:18px; padding:12px 15px; box-shadow:0 6px 0 #0d1226; }
    .kl-dip-bg { position:fixed; inset:0; z-index:10020; background:rgba(6,8,20,.88); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:14px; }
    .kl-dip-card { width:100%; max-width:560px; max-height:92vh; overflow-y:auto; background:linear-gradient(155deg,#292466,#141a40); border:3.5px solid #ffe047; border-radius:24px; padding:22px 18px; text-align:center; color:#fff8e7; box-shadow:0 24px 60px rgba(0,0,0,.65); }
    .kl-dip-card h2 { margin:6px 0; color:#ffe680; font-size:1.35rem; }
    .kl-dip-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:8px; margin:12px 0; }
    .kl-dip-box { background:rgba(255,255,255,.09); border:1.5px solid rgba(255,224,71,.42); border-radius:12px; padding:9px; display:flex; flex-direction:column; gap:2px; }
    .kl-dip-box span { font-size:0.74rem; color:#c8d5f2; }
    .kl-dip-box strong { font-size:0.94rem; color:#ffe680; }
    .kl-dip-actions { display:flex; justify-content:center; gap:10px; margin-top:14px; flex-wrap:wrap; }
    @media print {
      body.kl-print-diploma > *:not(#kl-diploma-overlay) { display:none !important; }
      body.kl-print-diploma #kl-diploma-overlay { position:static !important; background:#fff !important; padding:0 !important; }
      body.kl-print-diploma #kl-diploma-card { background:#fffdf5 !important; color:#1c1304 !important; border:4px solid #c99228 !important; box-shadow:none !important; }
      body.kl-print-diploma #kl-diploma-card h2, body.kl-print-diploma #kl-diploma-card strong { color:#2b1b04 !important; }
      body.kl-print-diploma #kl-diploma-card span { color:#555 !important; }
      body.kl-print-diploma .kl-dip-actions { display:none !important; }
    }
    .kl-rw-msg { min-height:20px; font-size:0.86rem; font-weight:800; color:#9bf3b4; margin:8px 0 4px; }
    .kl-pou-btn { appearance:none; border:2px solid #12172c; background:linear-gradient(180deg,#3b519e,#22316b); color:#fff9ea; font-weight:900; font-size:0.82rem; padding:7px 11px; border-radius:11px; cursor:pointer; touch-action:manipulation; box-shadow:0 3px 0 #0e1326; }
    .kl-pou-btn-gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-pou-pill { appearance:none; padding:5px 10px; border-radius:999px; border:2px solid #12172c; background:#19234a; color:#dbe5ff; font-size:0.78rem; font-weight:800; cursor:pointer; }
    .kl-pou-row { display:flex; flex-wrap:wrap; align-items:center; gap:7px; }
  `;
  document.head.appendChild(style);
}

function applyRewardUnlock(pet, itemId) {
  const item = SHOP_ITEMS.find((x) => x.id === itemId);
  if (!item) return;
  if (!pet.ownedItems.includes(item.id)) pet.ownedItems.push(item.id);
  if (item.cat === 'wallpaper') pet.roomTheme = item.val;
  else if (item.cat === 'species') pet.species = item.val;
  else if (item.cat === 'fur') pet.furColor = item.val;
  else if (item.cat === 'house') pet.houseLevel = Math.max(pet.houseLevel || 1, item.val);
  else if (item.cat === 'garden') { const g = new Set(pet.equipped?.garden || []); g.add(item.val); pet.equipped.garden = [...g]; }
  else if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) pet.equipped[item.cat] = item.val;
}

export function renderRewardsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureRewardsStyles();

  let subTab = 'missions';
  let toastMsg = '';

  function render() {
    const pet = evaluateBadges(loadPetState());
    const xp = getXpProgress(pet.xp);
    const rgStars = countModeStars(pet, 'dichoptic');
    const plStars = countModeStars(pet, 'patch');
    const plMaxStars = getGamesByIsland(5).length * 30;
    const readyMissions = countAvailableMissionRewards(pet);
    const unclaimedLvls = LEVEL_MILESTONES.filter((m) => pet.level >= m.level && !pet.claimedLevelRewards.includes(m.level)).length;
    const album = Array.isArray(pet.stickerAlbum) ? [...pet.stickerAlbum].reverse() : [];
    const pcTiles = pet.puzzlePostcard?.tiles || 0;
    const pendingDropsCount = pet.pendingDrops?.length || 0;
    const cup = pet.familyCup || { lenaWins: 0, parentWins: 0 };
    const rgEye = getLatestEyeTestSummary(pet, 'dichoptic');
    const patchEye = getLatestEyeTestSummary(pet, 'patch');

    let bodyHtml = '';
    if (subTab === 'missions') {
      bodyHtml = '<div id="kl-rw-missions-host"></div>';
    } else if (subTab === 'postcard') {
      bodyHtml = buildPostcardTabHtml(pet);
    } else if (subTab === 'album') {
      const nextGoal = ALBUM_MILESTONES.find((m) => m > album.length) || (album.length + 10);
      const lockedCount = Math.max(2, Math.min(5, nextGoal - album.length));
      const earnedHtml = album.map((st) => `
        <div class="kl-rw-stk ${st.holo ? 'holo' : ''}">
          <div class="kl-rw-stk-ico">${escapeHtml(st.ico)}</div>
          <div class="kl-rw-stk-dt">${escapeHtml(formatShortDate(st.date))}</div>
          <div style="font-size:0.66rem;color:${st.holo ? '#fff5b8' : '#9ee8bd'};">${st.holo ? '✨ HOLO' : (st.mode === 'patch' ? '🩹 Taśma' : '👓 R/G')}</div>
        </div>`).join('');
      const futureHtml = Array.from({ length: lockedCount }, (_, i) => `
        <div class="kl-rw-stk locked"><div class="kl-rw-stk-ico">✨</div><div class="kl-rw-stk-dt">#${album.length + i + 1}</div><div style="font-size:0.68rem;color:#9eb0d8;">Zagraj!</div></div>`).join('');
      bodyHtml = `<p style="margin:4px 0 8px;font-size:0.86rem;color:#c7d4f2;">Zebrano: <strong style="color:#ffe5a3;">${album.length}</strong> (kolejny próg: <strong>${nextGoal}</strong>). Naklejki za 3⭐, wygrane z Rodzicem i Epickie/Legendarne Dropy błyszczą efektem <strong>HOLO</strong>!</p><div class="kl-rw-album">${earnedHtml}${futureHtml}</div>`;
    } else if (subTab === 'road') {
      bodyHtml = `
        <p style="margin:4px 0 8px;font-size:0.86rem;color:#c7d4f2;">Każda ukończona runda daje <strong>+30 XP</strong> + bonusy! Odbieraj prezenty aż do Poziomu 50:</p>
        <div class="kl-rw-road">
          ${LEVEL_MILESTONES.map((m) => {
            const reached = pet.level >= m.level; const claimed = pet.claimedLevelRewards.includes(m.level);
            return `<div class="kl-rw-mile ${claimed ? 'done' : (reached ? 'ready' : '')}"><strong style="color:#ffe680;">Poziom ${m.level}</strong><span style="font-size:0.84rem;color:#e6eeff;">${escapeHtml(m.title)}</span><div style="margin-top:auto;">${claimed ? '<span style="font-size:0.8rem;color:#8cf2ad;font-weight:900;">✓ Odebrano</span>' : (reached ? `<button type="button" class="kl-rw-btn kl-rw-btn-gold" data-claim-lvl="${m.level}">🎁 Odbierz!</button>` : `<span style="font-size:0.78rem;color:#9eb0d8;">🔒 Jeszcze ${m.level - pet.level} poz.</span>`)}</div></div>`;
          }).join('')}
        </div>`;
    } else {
      const renderHist = (arr) => arr.length
        ? arr.map((h) => `<div class="kl-rw-stat" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span style="font-size:0.8rem;color:#c9d6f2;">📅 ${escapeHtml(h.date)}</span><strong style="color:#ffe680;">${h.minMm} mm</strong><span style="font-size:0.78rem;color:#9bf3b4;">${h.correct}/${h.total}</span></div>`).join('')
        : '<div style="font-size:0.8rem;color:#9eb0d8;">Brak zapisanych testów.</div>';

      bodyHtml = `
        <p style="margin:4px 0 10px;font-size:0.87rem;color:#d2dcf4;">Cotygodniowa 20-sekundowa zabawa z literką <strong>E</strong> (osobno w R/G i w Taśmie!).</p>
        <div class="kl-rw-row" style="margin-bottom:12px;">
          <button type="button" class="kl-rw-btn kl-rw-btn-gold" data-run-et="dichoptic">👓 Test 20s (R/G) ${rgEye.due ? '🎁' : '✓'}</button>
          <button type="button" class="kl-rw-btn" data-run-et="patch">🩹 Test 20s (Taśma) ${patchEye.due ? '🎁' : '✓'}</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px;">
          <div style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:0.84rem;color:#ffe680;">👓 Historia (R/G):</strong>${renderHist(rgEye.history)}</div>
          <div style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:0.84rem;color:#a8d8ff;">🩹 Historia (Taśma):</strong>${renderHist(patchEye.history)}</div>
        </div>`;
    }

    container.innerHTML = `
      <div class="kl-rw-wrap">
        <section class="kl-rw-card">
          <div class="kl-rw-row" style="justify-content:space-between;">
            <div><strong style="font-size:1.12rem;color:#ffe680;">🎁 Nagrody • ${escapeHtml(pet.petName)}</strong><span style="font-size:0.84rem;color:#c9d6f2;margin-left:6px;">${escapeHtml(getMasterTitle(xp.level))}</span></div>
            <span style="font-size:0.84rem;color:#ffe680;font-weight:900;">Poz. ${xp.level} / 50 (${pet.xp} XP)</span>
          </div>
          <div class="kl-rw-xpbar"><div class="kl-rw-xpfill" style="width:${xp.pct}%;"></div></div>
          <div class="kl-rw-stats">
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">💎 Szmaragdy</div><div class="kl-rw-stat-v">${pet.emeralds}</div></div>
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">⭐ Okulary R/G</div><div class="kl-rw-stat-v">${rgStars} / 720</div></div>
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">🩹 Taśma PL</div><div class="kl-rw-stat-v">${plStars} / ${plMaxStars}</div></div>
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">🔥 Seria dni</div><div class="kl-rw-stat-v">${pet.streakDays} dni</div></div>
          </div>
        </section>

        ${pendingDropsCount > 0 ? `
          <section class="kl-rw-drop-bar">
            <div><strong style="color:#ffe680;font-size:0.98rem;">🌟 Masz oczekujące Gwiezdne Dropy 3D! (×${pendingDropsCount})</strong><div style="font-size:0.78rem;color:#dbe5ff;">Stuknij 4 razy w 3D Gwiazdę i odkryj niespodzianki!</div></div>
            <button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-rw-open-drop">🌟 Otwórz 3D Drop!</button>
          </section>` : ''}

        <section class="kl-cup-bar">
          <div>
            <strong style="color:#ffe680;font-size:0.96rem;">🏆 Puchar Rodziny (ten tydzień): Lena ${cup.lenaWins} : ${cup.parentWins} Rodzic</strong>
            <div style="font-size:0.78rem;color:#d6e0f8;margin-top:2px;">Wyzwij Mamę lub Tatę w pojedynku 👨‍👧 Rodzic vs Lena!</div>
          </div>
          <button type="button" class="kl-rw-btn kl-rw-btn-gold" id="kl-rw-diploma">👑 Królewski Dyplom Leny</button>
        </section>

        ${buildWeeklyCalendarCardHtml(pet)}

        <section class="kl-rw-card">
          <div class="kl-rw-row">
            <button type="button" class="kl-rw-pill ${subTab === 'missions' ? 'active' : ''}" data-sub="missions">🎯 Misje ${readyMissions > 0 ? `(${readyMissions} 🎁)` : ''}</button>
            <button type="button" class="kl-rw-pill ${subTab === 'postcard' ? 'active' : ''}" data-sub="postcard">🧩 Pocztówka (${pcTiles}/9)${pcTiles >= 9 ? ' 🎁' : ''}</button>
            <button type="button" class="kl-rw-pill ${subTab === 'album' ? 'active' : ''}" data-sub="album">📒 Klaser (${album.length})</button>
            <button type="button" class="kl-rw-pill ${subTab === 'road' ? 'active' : ''}" data-sub="road">🏆 Ścieżka XP ${unclaimedLvls > 0 ? `(${unclaimedLvls} 🎁)` : ''}</button>
            <button type="button" class="kl-rw-pill ${subTab === 'eyetest' ? 'active' : ''}" data-sub="eyetest">👁️ Test 20s ${(rgEye.due || patchEye.due) ? '✨' : ''}</button>
          </div>
          <div class="kl-rw-msg">${escapeHtml(toastMsg)}</div>
          ${bodyHtml}
        </section>
      </div>`;

    bindWeeklyCalendarCard(container, {
      onClaimed: () => { toastMsg = '👑 Odebrano Królewską Nagrodę Tygodnia! (+80 💎, +60 XP i 2 Przysmaki!)'; callbacks.onStateChanged?.(); render(); }
    });
    container.querySelector('#kl-rw-open-drop')?.addEventListener('click', () => {
      hapticTap();
      openStarDropModal({ onComplete: () => { callbacks.onStateChanged?.(); render(); } });
    });
    container.querySelector('#kl-rw-diploma')?.addEventListener('click', () => {
      hapticTap();
      openRoyalDiplomaModal(pet, { rgStars, plStars, masterTitle: getMasterTitle(xp.level) });
    });
    container.querySelector('#kl-rw-claim-pc')?.addEventListener('click', () => {
      const res = claimPuzzlePostcard();
      if (!res) return;
      hapticChest();
      if (isCloudConfigured()) syncPetState().catch(() => {});
      toastMsg = '🖼️ Ukończono Pocztówkę! (+35 💎 i +25 XP!)';
      callbacks.onStateChanged?.(); render();
    });
    container.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => { hapticTap(); subTab = b.dataset.sub; toastMsg = ''; render(); }));
    container.querySelectorAll('[data-claim-lvl]').forEach((b) => b.addEventListener('click', () => {
      const m = LEVEL_MILESTONES.find((x) => x.level === Number(b.dataset.claimLvl)); if (!m) return;
      const p = loadPetState(); if (p.level < m.level || p.claimedLevelRewards.includes(m.level)) return;
      hapticChest(); p.claimedLevelRewards.push(m.level); p.emeralds += m.emeralds;
      if (m.unlockItem) applyRewardUnlock(p, m.unlockItem);
      savePetState(p, true); if (isCloudConfigured()) syncPetState().catch(() => {});
      toastMsg = `🎁 Odebrano nagrodę Poziomu ${m.level}: ${m.title}!`; callbacks.onStateChanged?.(); render();
    }));
    container.querySelectorAll('[data-run-et]').forEach((b) => b.addEventListener('click', () => {
      hapticTap();
      openWeeklyEyeTestModal({ initialMode: b.dataset.runEt, onComplete: (res) => { toastMsg = `👁️ Zapisano wynik (${res.mode === 'patch' ? 'Taśma' : 'R/G'}): ${res.minMm} mm!`; callbacks.onStateChanged?.(); render(); } });
    }));
    if (subTab === 'missions') {
      renderMissionsSection(container.querySelector('#kl-rw-missions-host'), {
        onMessage: (msg) => { toastMsg = msg; },
        onRewardClaimed: () => { hapticChest(); callbacks.onStateChanged?.(); render(); }
      });
    }
  }

  render();
  return () => {};
}
