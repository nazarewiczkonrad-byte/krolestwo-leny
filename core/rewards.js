/**
 * Królestwo Leny v5.0 — Zakładka „🎁 Nagrody” (Misje, Ścieżka XP, 48 Odznak, Mini-Test 20s)
 * Krok 7.4 | Czysty ES Module | Osobne gwiazdki R/G (720) i Taśma PL (150)
 */

import {
  loadPetState,
  savePetState,
  getXpProgress,
  getGameStars
} from './storage.js';
import {
  renderMissionsSection,
  countAvailableMissionRewards,
  evaluateBadges
} from './missions.js';
import { LEVEL_MILESTONES, SHOP_ITEMS, getMasterTitle } from './pou.js';
import { openWeeklyEyeTestModal, getLatestEyeTestSummary } from './eyetest.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { ISLANDS, getGamesByIsland } from '../games/registry.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function countModeStars(pet, mode) {
  return ISLANDS.filter((i) => i.mode === mode)
    .reduce((sum, isl) => sum + getGamesByIsland(isl.id).reduce((s, g) => s + getGameStars(pet, g.id).total, 0), 0);
}

function ensureRewardsStyles() {
  if (document.getElementById('kl-rw-styles')) return;
  const style = document.createElement('style');
  style.id = 'kl-rw-styles';
  style.textContent = `
    .kl-rw-wrap { display:flex; flex-direction:column; gap:14px; width:100%; max-width:1020px; min-width:0; margin:0 auto; padding:4px 0 28px; color:#f8f5ec; box-sizing:border-box; touch-action:manipulation; }
    .kl-rw-card { width:100%; max-width:100%; min-width:0; box-sizing:border-box; background:linear-gradient(155deg,rgba(22,31,58,.88),rgba(13,19,38,.92)); border:1.5px solid rgba(246,206,114,.36); border-radius:20px; padding:15px; box-shadow:0 12px 30px rgba(5,8,22,.4); }
    .kl-rw-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px; min-width:0; }
    .kl-rw-xpbar { width:100%; height:10px; border-radius:999px; background:rgba(255,255,255,.11); overflow:hidden; margin:6px 0 10px; }
    .kl-rw-xpfill { height:100%; border-radius:999px; background:linear-gradient(90deg,#62d49a,#f5c65b); }
    .kl-rw-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr)); gap:8px; }
    .kl-rw-stat { background:rgba(10,16,34,.78); border:1px solid rgba(246,206,114,.22); border-radius:12px; padding:9px 10px; }
    .kl-rw-stat-k { font-size:0.73rem; color:#aebce0; }
    .kl-rw-stat-v { font-size:1.0rem; font-weight:900; color:#ffe5a3; margin-top:2px; }
    .kl-rw-pill { appearance:none; padding:7px 12px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.8); color:#d5def5; font-size:0.82rem; font-weight:700; cursor:pointer; touch-action:manipulation; }
    .kl-rw-pill.active { background:linear-gradient(180deg,#f6cc6d,#d3992e); color:#1b1204; border-color:#fff0bd; }
    .kl-rw-btn { appearance:none; border:1.5px solid rgba(246,206,114,.44); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:800; font-size:0.84rem; padding:8px 13px; border-radius:12px; cursor:pointer; touch-action:manipulation; }
    .kl-rw-btn-gold { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; }
    .kl-rw-road { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,205px),1fr)); gap:10px; margin-top:10px; }
    .kl-rw-mile { background:rgba(10,16,34,.82); border:1.5px solid rgba(255,255,255,.14); border-radius:15px; padding:12px; display:flex; flex-direction:column; gap:6px; }
    .kl-rw-mile.ready { border-color:#ffd978; background:linear-gradient(155deg,rgba(66,52,20,.72),rgba(18,24,48,.92)); }
    .kl-rw-mile.done { border-color:rgba(102,224,158,.45); opacity:.84; }
    .kl-rw-msg { min-height:20px; font-size:0.86rem; font-weight:700; color:#9bf3b4; margin:8px 0 4px; }
    /* Wspólne klasy przycisków używane przez missions.js również bez odwiedzania Pupila */
    .kl-pou-btn { appearance:none; border:1.5px solid rgba(246,206,114,.44); background:linear-gradient(180deg,rgba(54,74,128,.9),rgba(30,44,82,.94)); color:#fff9ea; font-weight:800; font-size:0.82rem; padding:7px 11px; border-radius:11px; cursor:pointer; touch-action:manipulation; }
    .kl-pou-btn-gold { background:linear-gradient(180deg,#f5c965,#cd9228); color:#1b1204; border-color:#ffeaad; }
    .kl-pou-pill { appearance:none; padding:5px 10px; border-radius:999px; border:1.5px solid rgba(255,255,255,.18); background:rgba(12,18,36,.8); color:#d5def5; font-size:0.78rem; font-weight:700; cursor:pointer; }
    .kl-pou-row { display:flex; flex-wrap:wrap; align-items:center; gap:7px; }
  `;
  document.head.appendChild(style);
}

function applyRewardUnlock(pet, itemId) {
  const item = SHOP_ITEMS.find((x) => x.id === itemId);
  if (!item) return;
  if (!pet.ownedItems.includes(item.id)) pet.ownedItems.push(item.id);
  if (item.cat === 'species') pet.species = item.val;
  else if (item.cat === 'fur') pet.furColor = item.val;
  else if (item.cat === 'house') pet.houseLevel = Math.max(pet.houseLevel || 1, item.val);
  else if (item.cat === 'garden') {
    const g = new Set(pet.equipped?.garden || []);
    g.add(item.val);
    pet.equipped.garden = [...g];
  } else if (['hat', 'wings', 'hand', 'aura', 'companion'].includes(item.cat)) {
    pet.equipped[item.cat] = item.val;
  }
}

export function renderRewardsView(container, callbacks = {}) {
  if (!container) return () => {};
  ensureRewardsStyles();

  let subTab = 'missions'; // 'missions' | 'road' | 'eyetest'
  let toastMsg = '';

  function render() {
    const pet = evaluateBadges(loadPetState());
    const xp = getXpProgress(pet.xp);
    const rgStars = countModeStars(pet, 'dichoptic');
    const plStars = countModeStars(pet, 'patch');
    const readyMissions = countAvailableMissionRewards(pet);
    const unclaimedLvls = LEVEL_MILESTONES.filter((m) => pet.level >= m.level && !pet.claimedLevelRewards.includes(m.level)).length;
    const rgEye = getLatestEyeTestSummary(pet, 'dichoptic');
    const patchEye = getLatestEyeTestSummary(pet, 'patch');

    let bodyHtml = '';
    if (subTab === 'missions') {
      bodyHtml = '<div id="kl-rw-missions-host"></div>';
    } else if (subTab === 'road') {
      bodyHtml = `
        <p style="margin:4px 0 8px;font-size:0.86rem;color:#c7d4f2;">
          Każda ukończona runda (R/G lub Matowa Taśma) daje <strong>+30 XP</strong> + bonusy! Odbieraj darmowe prezenty aż do Poziomu 50:
        </p>
        <div class="kl-rw-road">
          ${LEVEL_MILESTONES.map((m) => {
            const reached = pet.level >= m.level;
            const claimed = pet.claimedLevelRewards.includes(m.level);
            return `
              <div class="kl-rw-mile ${claimed ? 'done' : (reached ? 'ready' : '')}">
                <strong style="color:#ffe39d;">Poziom ${m.level}</strong>
                <span style="font-size:0.84rem;color:#e6eeff;">${escapeHtml(m.title)}</span>
                <div style="margin-top:auto;">
                  ${claimed
                    ? '<span style="font-size:0.8rem;color:#8cf2ad;font-weight:800;">✓ Odebrano</span>'
                    : (reached
                        ? `<button type="button" class="kl-rw-btn kl-rw-btn-gold" data-claim-lvl="${m.level}">🎁 Odbierz!</button>`
                        : `<span style="font-size:0.78rem;color:#9eb0d8;">🔒 Jeszcze ${m.level - pet.level} poz.</span>`)}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    } else {
      const renderHist = (arr) => arr.length
        ? arr.map((h) => `<div class="kl-rw-stat" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span style="font-size:0.8rem;color:#c9d6f2;">📅 ${escapeHtml(h.date)}</span><strong style="color:#ffe5a3;">${h.minMm} mm</strong><span style="font-size:0.78rem;color:#9bf3b4;">${h.correct}/${h.total}</span></div>`).join('')
        : '<div style="font-size:0.8rem;color:#9eb0d8;">Brak zapisanych testów.</div>';

      bodyHtml = `
        <p style="margin:4px 0 10px;font-size:0.87rem;color:#d2dcf4;line-height:1.45;">
          Cotygodniowa 20-sekundowa zabawa z literką <strong>E</strong> (osobno w Okularach R/G i w Matowej Taśmie!).
        </p>
        <div class="kl-rw-row" style="margin-bottom:12px;">
          <button type="button" class="kl-rw-btn kl-rw-btn-gold" data-run-et="dichoptic">👓 Test 20s (R/G) ${rgEye.due ? '🎁' : '✓'}</button>
          <button type="button" class="kl-rw-btn" data-run-et="patch">🩹 Test 20s (Taśma) ${patchEye.due ? '🎁' : '✓'}</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px;">
          <div style="display:flex;flex-direction:column;gap:6px;">
            <strong style="font-size:0.84rem;color:#ffe39d;">👓 Historia (Okulary R/G):</strong>
            ${renderHist(rgEye.history)}
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <strong style="font-size:0.84rem;color:#a8d8ff;">🩹 Historia (Matowa Taśma):</strong>
            ${renderHist(patchEye.history)}
          </div>
        </div>`;
    }

    container.innerHTML = `
      <div class="kl-rw-wrap">
        <section class="kl-rw-card">
          <div class="kl-rw-row" style="justify-content:space-between;">
            <div>
              <strong style="font-size:1.12rem;color:#ffe39d;">🎁 Nagrody i Osiągnięcia • ${escapeHtml(pet.petName)}</strong>
              <span style="font-size:0.84rem;color:#c9d6f2;margin-left:6px;">${escapeHtml(getMasterTitle(xp.level))}</span>
            </div>
            <span style="font-size:0.84rem;color:#ffe5a3;font-weight:800;">Poz. ${xp.level} / 50 (${pet.xp} XP)</span>
          </div>
          <div class="kl-rw-xpbar"><div class="kl-rw-xpfill" style="width:${xp.pct}%;"></div></div>
          <div class="kl-rw-stats">
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">💎 Szmaragdy</div><div class="kl-rw-stat-v">${pet.emeralds}</div></div>
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">⭐ Okulary R/G</div><div class="kl-rw-stat-v">${rgStars} / 720</div></div>
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">🩹 Taśma PL</div><div class="kl-rw-stat-v">${plStars} / 150</div></div>
            <div class="kl-rw-stat"><div class="kl-rw-stat-k">🔥 Seria dni</div><div class="kl-rw-stat-v">${pet.streakDays} dni</div></div>
          </div>
        </section>

        <section class="kl-rw-card">
          <div class="kl-rw-row">
            <button type="button" class="kl-rw-pill ${subTab === 'missions' ? 'active' : ''}" data-sub="missions">🎯 Misje & Odznaki ${readyMissions > 0 ? `(${readyMissions} 🎁)` : ''}</button>
            <button type="button" class="kl-rw-pill ${subTab === 'road' ? 'active' : ''}" data-sub="road">🏆 Ścieżka XP ${unclaimedLvls > 0 ? `(${unclaimedLvls} 🎁)` : ''}</button>
            <button type="button" class="kl-rw-pill ${subTab === 'eyetest' ? 'active' : ''}" data-sub="eyetest">👁️ Mini-Test 20s ${(rgEye.due || patchEye.due) ? '✨' : ''}</button>
          </div>
          <div class="kl-rw-msg">${escapeHtml(toastMsg)}</div>
          ${bodyHtml}
        </section>
      </div>`;

    container.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
      subTab = b.dataset.sub; toastMsg = ''; render();
    }));

    container.querySelectorAll('[data-claim-lvl]').forEach((b) => b.addEventListener('click', () => {
      const m = LEVEL_MILESTONES.find((x) => x.level === Number(b.dataset.claimLvl));
      if (!m) return;
      const p = loadPetState();
      if (p.level < m.level || p.claimedLevelRewards.includes(m.level)) return;
      p.claimedLevelRewards.push(m.level);
      p.emeralds += m.emeralds;
      if (m.unlockItem) applyRewardUnlock(p, m.unlockItem);
      savePetState(p, true);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      toastMsg = `🎁 Odebrano nagrodę Poziomu ${m.level}: ${m.title}!`;
      callbacks.onStateChanged?.();
      render();
    }));

    container.querySelectorAll('[data-run-et]').forEach((b) => b.addEventListener('click', () => {
      openWeeklyEyeTestModal({
        initialMode: b.dataset.runEt,
        onComplete: (res) => {
          toastMsg = `👁️ Zapisano wynik (${res.mode === 'patch' ? 'Taśma' : 'R/G'}): ${res.minMm} mm!`;
          callbacks.onStateChanged?.();
          render();
        }
      });
    }));

    if (subTab === 'missions') {
      renderMissionsSection(container.querySelector('#kl-rw-missions-host'), {
        onMessage: (msg) => { toastMsg = msg; },
        onRewardClaimed: () => {
          callbacks.onStateChanged?.();
          render();
        }
      });
    }
  }

  render();
  return () => {};
}
