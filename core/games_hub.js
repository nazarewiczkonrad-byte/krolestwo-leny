/**
 * Królestwo Leny v11.5 — Katalog Gier 1:1 jak „TROPHY GAME MODES” w Brawl Stars
 * 2 rzędy × 3/4 żywe animowane kafelki z przewijaniem w bok + Modal wyboru poziomu po kliknięciu
 */

import {
  clamp, loadParentConfig, loadPetState, getDailyLimitStatus, getGameStars,
  getMaxUnlockedLevel, getPlBestThreshold, loadUiState, saveUiState, setSelectedGlassesMode
} from './storage.js';
import { buildWeeklyCalendarCardHtml, bindWeeklyCalendarCard } from './rewards.js';
import { buildModeSwitchBarHtml, bindModeSwitchBar, getGlassesSvg } from './modegate.js';
import { getDailyAdventure, buildAdventureCardHtml, bindAdventureCard } from './adventure.js';
import { openFamilyDuelModal, buildFamilyCoopCardHtml, bindFamilyCoopCard } from './family_club.js';
import { buildMasteryBadgeHtml } from './mastery.js';
import { brawlIcon } from './brawl_icons.js';
import { PREV_W, PREV_H, getShortGameHint, mountGamePreviews } from './previews.js';
import { hapticTap } from './haptics.js';
import { staggerCards } from './ui_juice.js';
import { ISLANDS, GAMES_CATALOG, getGamesByIsland, getPlGames, getPatchActionGames } from '../games/registry.js';

const DUEL_GAME_IDS = new Set(['catcher', 'hockey', 'breaker', 'tictactoe']);

const CARD_BANDS = Object.freeze({
  1: 'linear-gradient(180deg, #38bdf8 0%, #1d64e8 100%)', // Błękit (Śledzenie)
  2: 'linear-gradient(180deg, #ffbe3b 0%, #e06b0d 100%)', // Pomarańcz (Sakkady)
  3: 'linear-gradient(180deg, #c084fc 0%, #7e22ce 100%)', // Fiolet (Precyzja)
  4: 'linear-gradient(180deg, #f472b6 0%, #be185d 100%)', // Magenta (Fuzja)
  5: 'linear-gradient(180deg, #2dd4bf 0%, #0369a1 100%)'  // Turkus (Taśma PL)
});

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatMinSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

function formatPlBest(gameId, val) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return '—';
  const v = Number(val);
  if (gameId === 'vernier' || gameId === 'mot') return `${v.toFixed(1)} mm`;
  if (gameId === 'crowding' || gameId === 'reading') return `${v.toFixed(2)}×`;
  return `${Math.round(v)}%`;
}

function isWeekendNow() { const d = new Date().getDay(); return d === 0 || d === 6; }

function ensureGamesHubStyles() {
  if (document.getElementById('kl-ghub-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-ghub-styles';
  s.textContent = `
    .sc-gh-wrap { display:flex; flex-direction:column; gap:8px; height:calc(var(--kl-vh,100vh) - 64px); min-height:280px; max-width:1180px; width:100%; margin:0 auto; padding:2px 6px 6px; box-sizing:border-box; overflow:hidden; }
    .sc-gh-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
    .sc-gh-top-r { display:flex; align-items:center; gap:7px; flex-wrap:wrap; }
    .sc-gh-pill { display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border-radius:10px; border:2.5px solid #090d1f; background:#0f1940; box-shadow:0 3px 0 #090d1f; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:900; color:#e0ecff; }
    .sc-gh-minibar { width:58px; height:8px; border-radius:999px; background:#070a18; border:1.5px solid #090d1f; overflow:hidden; }
    .sc-gh-minifill { height:100%; background:linear-gradient(90deg,#4ade80,#ffe84d); }
    .sc-gh-btn-sm { appearance:none; display:inline-flex; align-items:center; gap:5px; padding:6px 11px; border-radius:10px; border:2.5px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.74rem; font-weight:900; text-transform:uppercase; cursor:pointer; transform:skewX(-6deg); }
    .sc-gh-btn-sm > span { transform:skewX(6deg); display:inline-flex; align-items:center; gap:5px; }
    .sc-gh-btn-sm:active { transform:skewX(-6deg) translateY(2px); }

    /* Karuzela 2 rzędy przewijane w bok (6/8 gier na ekranie!) */
    .sc-gh-stage { position:relative; flex:1 1 0%; min-height:0; display:flex; align-items:stretch; }
    .sc-gh-rail { flex:1 1 0%; display:grid; grid-auto-flow:column; grid-template-rows:repeat(2, minmax(0, 1fr)); grid-auto-columns:clamp(196px, 28vw, 258px); gap:10px 12px; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; overscroll-behavior-x:contain; scroll-snap-type:x proximity; padding:4px 8px 8px; scrollbar-width:thin; scrollbar-color:#ffe84d #090d1f; }
    .sc-gh-rail::-webkit-scrollbar { height:7px; }
    .sc-gh-rail::-webkit-scrollbar-track { background:#090d1f; border-radius:999px; }
    .sc-gh-rail::-webkit-scrollbar-thumb { background:#ffe84d; border-radius:999px; }

    .sc-gm-card { appearance:none; position:relative; padding:0; border:3.5px solid #090d1f; border-radius:12px; background:#0b1129; box-shadow:0 5px 0 #090d1f; overflow:hidden; display:flex; flex-direction:column; color:#fff; text-align:left; cursor:pointer; scroll-snap-align:start; transition:transform .1s ease; -webkit-tap-highlight-color:transparent; }
    .sc-gm-card:active { transform:scale(0.97) translateY(2px); box-shadow:0 2px 0 #090d1f; }
    .sc-gm-top { flex:0 0 auto; height:24px; background:#0c0f1e; border-bottom:2.5px solid #090d1f; display:flex; align-items:center; justify-content:space-between; padding:0 7px; gap:4px; font-family:var(--sc-font,system-ui); font-size:0.62rem; font-weight:900; color:#ffe866; }
    .sc-gm-band { flex:0 0 auto; display:flex; align-items:center; gap:7px; padding:4px 8px; border-bottom:2.5px solid #090d1f; min-width:0; }
    .sc-gm-ico { width:30px; height:30px; border-radius:8px; border:2px solid #090d1f; background:rgba(9,13,31,0.38); display:flex; align-items:center; justify-content:center; font-size:1.22rem; flex-shrink:0; box-shadow:0 2px 0 rgba(9,13,31,0.45); }
    .sc-gm-tmeta { min-width:0; flex:1 1 0%; }
    .sc-gm-name { font-family:var(--sc-font,system-ui); font-size:0.78rem; font-weight:900; text-transform:uppercase; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:-1.5px -1.5px 0 #090d1f,1.5px -1.5px 0 #090d1f,-1.5px 1.5px 0 #090d1f,1.5px 1.5px 0 #090d1f,0 2px 0 #090d1f; line-height:1.1; }
    .sc-gm-sub { font-size:0.62rem; font-weight:800; color:rgba(255,255,255,0.92); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:0 1px 0 rgba(9,13,31,0.65); }
    .sc-gm-prev { position:relative; flex:1 1 0%; min-height:0; background:#070a14; overflow:hidden; }
    .sc-gm-cv { display:block; width:100%; height:100%; object-fit:cover; }
    .sc-gm-rib { position:absolute; top:26px; right:-20px; z-index:4; width:74px; text-align:center; background:#ffe84d; color:#090d1f; border-top:2px solid #090d1f; border-bottom:2px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.54rem; font-weight:900; padding:1px 0; transform:rotate(34deg); pointer-events:none; }
    .sc-gm-rib.hot { background:#ff4d6d; color:#fff; }
    .sc-gm-lvlpill { position:absolute; right:6px; bottom:5px; z-index:3; padding:2px 7px; border-radius:999px; border:2px solid #090d1f; background:rgba(9,13,31,0.88); font-family:var(--sc-font,system-ui); font-size:0.6rem; font-weight:900; color:#ffe866; }

    /* Dolny pasek kategorii (1:1 jak TROPHIES / RANKED / COMMUNITY) */
    .sc-gh-tabs { flex:0 0 auto; display:flex; align-items:center; justify-content:center; gap:6px; overflow-x:auto; padding:2px 4px; }
    .sc-gh-tab { appearance:none; border:2.5px solid #090d1f; border-radius:10px; padding:6px 12px; background:#12245c; color:#cbd5e1; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:900; text-transform:uppercase; cursor:pointer; box-shadow:0 3px 0 #090d1f; transform:skewX(-6deg); white-space:nowrap; }
    .sc-gh-tab.active { background:linear-gradient(180deg,#fff05c,#f59e0b); color:#090d1f; }
    .sc-gh-tab > span { display:inline-block; transform:skewX(6deg); }

    /* Modal wyboru poziomu po kliknięciu miniaturki */
    .sc-gm-mod-ov { position:fixed; inset:0; z-index:10045; background:rgba(5,10,30,0.82); display:flex; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
    .sc-gm-mod { width:min(760px, 100%); max-height:calc(var(--kl-vh,100vh) - 20px); overflow-y:auto; background:linear-gradient(180deg,#1a3378,#0f1d4a); border:4px solid #090d1f; border-radius:18px; box-shadow:0 10px 0 #090d1f; padding:12px 14px; color:#fff; display:flex; flex-direction:column; gap:10px; }
    .sc-gm-mod-grid { display:grid; grid-template-columns:1.05fr 1fr; gap:12px; align-items:stretch; }
    .sc-gm-mod-prev { border:3.5px solid #090d1f; border-radius:14px; overflow:hidden; background:#070a14; display:flex; flex-direction:column; }
    .sc-gm-mod-prev canvas { width:100%; height:auto; aspect-ratio:300 / 136; display:block; }
    .sc-gm-mod-hint { padding:7px 10px; font-size:0.8rem; font-weight:900; color:#e6f2ff; background:#0c1433; border-top:2.5px solid #090d1f; text-align:center; }
    @media (max-width: 600px) { .sc-gm-mod-grid { grid-template-columns:1fr; } }
    @media (max-height: 430px) {
      .sc-gh-wrap { height:calc(var(--kl-vh,100vh) - 52px); gap:5px; }
      .sc-gh-rail { grid-auto-columns:clamp(180px, 27vw, 230px); gap:8px 10px; }
      .sc-gm-top { height:20px; font-size:0.58rem; }
      .sc-gm-band { padding:3px 7px; }
      .sc-gm-ico { width:26px; height:26px; font-size:1.05rem; }
      .sc-gh-tab { padding:4px 10px; font-size:0.66rem; }
    }
  `;
  document.head.appendChild(s);
}

export function renderGamesHubView(main, {
  hubErrorMsg = '',
  hubNoticeMsg = '',
  onRefresh,
  onLaunchGame,
  onBackToKingdom,
  onPickSurprise,
  onStateChanged
}) {
  ensureGamesHubStyles();
  const pet = loadPetState();
  const cfg = loadParentConfig();
  const ui = loadUiState();
  const glassesMode = ui.glassesMode || 'dichoptic';
  const activeMode = ui.lastTherapyMode === 'patch' ? 'patch' : 'dichoptic';
  const weekend = isWeekendNow();
  const advIds = new Set(getDailyAdventure(activeMode, pet, cfg).steps.map((s) => s.gameId));

  // Twarda blokada w zwykłych okularach (Święta Zasada Medyczna nr 4!)
  if (glassesMode === 'normal') {
    main.innerHTML = `
      <div class="kl-hub-wrap">
        ${buildModeSwitchBarHtml(activeMode, 'normal')}
        <section class="kl-lock-card">
          ${getGlassesSvg('normal', 150)}
          <h2 class="sc-txt" style="margin:0;color:#ffe84d;font-size:1.22rem;">Gry wyłączone w zwykłych okularach</h2>
          <p style="margin:0;max-width:460px;font-size:0.88rem;color:#e0ecff;font-weight:800;">Załóż <strong>Okulary R/G</strong> lub <strong>Matową Taśmę</strong> i wybierz tryb!</p>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
            <button type="button" class="kl-play-btn" style="width:auto;" id="kl-unlock-rg">${brawlIcon('glasses', 20)} Mam Okulary R/G</button>
            <button type="button" class="kl-play-btn patch-btn" style="width:auto;" id="kl-unlock-patch">${brawlIcon('patch', 20)} Mam Taśmę</button>
            <button type="button" class="kl-duel-btn" style="width:auto;padding:10px 15px;" id="kl-back-pou">${brawlIcon('home', 18)} Wróć do Leny</button>
          </div>
        </section>
      </div>`;
    bindModeSwitchBar(main, () => { hapticTap(); onRefresh?.(); });
    main.querySelector('#kl-unlock-rg')?.addEventListener('click', () => { hapticTap(); setSelectedGlassesMode('dichoptic'); onRefresh?.(); });
    main.querySelector('#kl-unlock-patch')?.addEventListener('click', () => { hapticTap(); setSelectedGlassesMode('patch'); onRefresh?.(); });
    main.querySelector('#kl-back-pou')?.addEventListener('click', () => { hapticTap(); onBackToKingdom?.(); });
    return () => {};
  }

  const daily = getDailyLimitStatus(pet, cfg, activeMode);
  const goalPct = Math.min(100, Math.round((daily.totalPlayedSec / 600) * 100));
  const goalMinDone = (daily.totalPlayedSec / 60).toFixed(1).replace('.0', '');

  let tabs = [];
  let activeCatKey = '';
  let gamesList = [];

  if (activeMode === 'patch') {
    const plGames = getPlGames();
    const actGames = getPatchActionGames();
    tabs = [
      { id: 'pl', label: `🩹 Badania PL (${plGames.length})` },
      { id: 'act', label: `⚡ Akcja (${actGames.length})` },
      { id: 'all_p', label: `✨ Wszystkie (${plGames.length + actGames.length})` }
    ];
    activeCatKey = tabs.some((t) => t.id === ui.lastPatchTab) ? ui.lastPatchTab : 'pl';
    gamesList = activeCatKey === 'act' ? actGames : (activeCatKey === 'all_p' ? [...plGames, ...actGames] : plGames);
  } else {
    const rgIslands = ISLANDS.filter((i) => i.mode === 'dichoptic');
    tabs = [
      ...rgIslands.map((isl) => ({ id: String(isl.id), label: `${isl.icon} ${isl.shortName}` })),
      { id: 'all_rg', label: `⚡ Wszystkie (24)` }
    ];
    const savedIsl = String(ui.lastIsland || 1);
    activeCatKey = tabs.some((t) => t.id === savedIsl) ? savedIsl : '1';
    gamesList = activeCatKey === 'all_rg'
      ? GAMES_CATALOG.filter((g) => g.mode === 'dichoptic' && g.available)
      : getGamesByIsland(Number(activeCatKey));
  }

  const cardsHtml = gamesList.map((g) => {
    const isPl = Boolean(g.isPlGame);
    const starKey = (activeMode === 'patch' && !isPl) ? `${g.id}__patch` : g.id;
    const gStars = getGameStars(pet, starKey);
    const maxUnlocked = getMaxUnlockedLevel(pet, starKey, cfg.unlockAllLevels);
    const selectedLvl = Math.round(clamp(Number(ui.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1));
    const isDuel = DUEL_GAME_IDS.has(g.id);
    const bandBg = CARD_BANDS[isPl ? 5 : g.island] || CARD_BANDS[1];
    const ribHtml = (weekend && isDuel) ? '<span class="sc-gm-rib hot">TURNIEJ</span>' : (advIds.has(g.id) ? '<span class="sc-gm-rib">DZISIAJ</span>' : '');
    return `
      <button type="button" class="sc-gm-card" data-open-game="${g.id}">
        ${ribHtml}
        <div class="sc-gm-top">
          ${buildMasteryBadgeHtml(gStars.total)}
          <span>★ ${gStars.total}/30</span>
        </div>
        <div class="sc-gm-band" style="background:${bandBg};">
          <div class="sc-gm-ico">${g.icon}</div>
          <div class="sc-gm-tmeta">
            <div class="sc-gm-name">${escapeHtml(g.name)}</div>
            <div class="sc-gm-sub">${escapeHtml(g.tag || '')}</div>
          </div>
        </div>
        <div class="sc-gm-prev">
          <canvas class="sc-gm-cv" width="${PREV_W}" height="${PREV_H}" data-prev-game="${g.id}" data-prev-mode="${activeMode}"></canvas>
          <span class="sc-gm-lvlpill">POZ. ${selectedLvl}</span>
        </div>
      </button>`;
  }).join('');

  const timeUsed = activeMode === 'patch' ? formatMinSec(daily.patchPlayedSec) : formatMinSec(daily.dichopticPlayedSec);
  const timeLim = activeMode === 'patch' ? daily.patchLimitMin : daily.dichopticLimitMin;

  main.innerHTML = `
    <div class="sc-gh-wrap">
      <div class="sc-gh-top">
        ${buildModeSwitchBarHtml(activeMode, glassesMode)}
        <div class="sc-gh-top-r">
          <div class="sc-gh-pill" title="Dzisiejszy cel 10 minut">
            <span>⏱️ ${timeUsed}/${timeLim}m</span>
            <div class="sc-gh-minibar"><div class="sc-gh-minifill" style="width:${goalPct}%;"></div></div>
            <span style="color:#ffe84d;">${goalMinDone}/10m</span>
          </div>
          <button type="button" class="sc-gh-btn-sm sc-btn-blue" id="sc-gh-plan"><span>📅 PLAN & KLUB</span></button>
          <button type="button" class="sc-gh-btn-sm sc-btn-yellow" id="sc-gh-surprise"><span>${brawlIcon('drop', 16)} LOSUJ</span></button>
        </div>
      </div>
      ${hubNoticeMsg ? `<div class="kl-hub-ok" style="padding:6px 12px;font-size:0.8rem;">${escapeHtml(hubNoticeMsg)}</div>` : ''}
      ${hubErrorMsg ? `<div class="kl-hub-err" style="padding:6px 12px;font-size:0.8rem;">⚠️ ${escapeHtml(hubErrorMsg)}</div>` : ''}
      <div class="sc-gh-stage">
        <div class="sc-gh-rail" id="sc-gh-rail">${cardsHtml}</div>
      </div>
      <div class="sc-gh-tabs" role="tablist">
        ${tabs.map((t) => `<button type="button" class="sc-gh-tab ${t.id === activeCatKey ? 'active' : ''}" data-gh-tab="${t.id}"><span>${escapeHtml(t.label)}</span></button>`).join('')}
      </div>
    </div>`;

  let modalCleanup = null;
  let railPrevCleanup = mountGamePreviews(main);
  staggerCards(main, '.sc-gm-card');

  const closeAnyModal = (ov) => {
    if (typeof modalCleanup === 'function') { try { modalCleanup(); } catch { /* ok */ } modalCleanup = null; }
    ov?.remove();
  };

  function openGameDetailModal(g) {
    const pNow = loadPetState();
    const uiNow = loadUiState();
    const isPl = Boolean(g.isPlGame);
    const starKey = (activeMode === 'patch' && !isPl) ? `${g.id}__patch` : g.id;
    const gStars = getGameStars(pNow, starKey);
    const maxUnlocked = getMaxUnlockedLevel(pNow, starKey, cfg.unlockAllLevels);
    let selectedLvl = Math.round(clamp(Number(uiNow.lastLevelByGame?.[starKey]) || 1, 1, maxUnlocked, 1));
    const best = pNow.bestScores?.[starKey];
    const plBest = isPl ? getPlBestThreshold(pNow, g.id) : null;
    const cup = pNow.familyCup || { lenaWins: 0, parentWins: 0 };
    const isDuel = DUEL_GAME_IDS.has(g.id);

    const ov = document.createElement('div');
    ov.className = 'sc-gm-mod-ov';
    document.body.appendChild(ov);

    const renderModal = () => {
      const lvlButtons = [];
      for (let lvl = 1; lvl <= 10; lvl += 1) {
        const unlocked = lvl <= maxUnlocked;
        const st = gStars.levels[String(lvl)] || 0;
        const icons = unlocked ? (st > 0 ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆') : '🔒';
        lvlButtons.push(`<button type="button" class="kl-lvl-btn ${lvl === selectedLvl ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-m-lvl="${lvl}" ${unlocked ? '' : 'disabled'}><span>${lvl}${lvl >= 6 ? '👑' : ''}</span><span class="kl-lvl-stars">${icons}</span></button>`);
      }

      const recordLine = isPl
        ? `🎯 Najlepszy próg: <strong>${escapeHtml(formatPlBest(g.id, plBest))}</strong>`
        : (best ? `🏆 Rekord: <strong>${best.score || 0} pkt</strong> • Celność: <strong>${best.accuracyPct || 0}%</strong>` : '🌟 Pierwsza runda przed Tobą!');

      ov.innerHTML = `
        <div class="sc-gm-mod" role="dialog" aria-label="${escapeHtml(g.name)}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="font-size:1.4rem;">${g.icon}</span>
              <h2 class="sc-txt" style="margin:0;font-size:1.05rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(g.name)}</h2>
              ${buildMasteryBadgeHtml(gStars.total)}
            </div>
            <button type="button" class="sc-gh-btn-sm sc-btn-blue" id="sc-m-close"><span>✕</span></button>
          </div>
          <div class="sc-gm-mod-grid">
            <div class="sc-gm-mod-prev">
              <canvas width="${PREV_W}" height="${PREV_H}" data-prev-game="${g.id}" data-prev-mode="${activeMode}"></canvas>
              <div class="sc-gm-mod-hint">${escapeHtml(getShortGameHint(g.id))}</div>
              <div style="padding:5px 8px;font-size:0.74rem;color:#bae6fd;text-align:center;font-weight:800;">${recordLine}</div>
            </div>
            <div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
              <div>
                <div style="font-family:var(--sc-font,system-ui);font-size:0.72rem;color:#ffe84d;margin-bottom:5px;text-transform:uppercase;">Wybierz poziom (1–10):</div>
                <div class="kl-lvl-grid">${lvlButtons.join('')}</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:7px;">
                <button type="button" class="kl-play-btn ${activeMode === 'patch' ? 'patch-btn' : ''}" id="sc-m-play">${brawlIcon('play', 20)} <span>GRAJ — POZ. ${selectedLvl}</span></button>
                ${isDuel ? `<button type="button" class="kl-duel-btn ${weekend ? 'weekend' : ''}" id="sc-m-duel">${brawlIcon('friends', 18)} <span>${weekend ? 'TURNIEJ' : 'POJEDYNEK'} (${cup.lenaWins}:${cup.parentWins})</span></button>` : ''}
              </div>
            </div>
          </div>
        </div>`;

      if (typeof modalCleanup === 'function') { try { modalCleanup(); } catch { /* ok */ } }
      modalCleanup = mountGamePreviews(ov);

      ov.querySelector('#sc-m-close')?.addEventListener('click', () => { hapticTap(); closeAnyModal(ov); });
      ov.querySelectorAll('[data-m-lvl]').forEach((b) => b.addEventListener('click', () => {
        hapticTap();
        selectedLvl = Number(b.dataset.mLvl) || 1;
        const cur = loadUiState();
        saveUiState({ lastLevelByGame: { ...(cur.lastLevelByGame || {}), [starKey]: selectedLvl } });
        const pill = main.querySelector(`[data-open-game="${g.id}"] .sc-gm-lvlpill`);
        if (pill) pill.textContent = `POZ. ${selectedLvl}`;
        renderModal();
      }));
      ov.querySelector('#sc-m-play')?.addEventListener('click', () => {
        hapticTap();
        closeAnyModal(ov);
        onLaunchGame?.({ gameId: g.id, level: selectedLvl, therapyMode: activeMode });
      });
      ov.querySelector('#sc-m-duel')?.addEventListener('click', () => {
        hapticTap();
        openFamilyDuelModal({
          gameName: g.name,
          gameIcon: g.icon,
          onStart: (rivalName) => {
            closeAnyModal(ov);
            onLaunchGame?.({ gameId: g.id, level: selectedLvl, therapyMode: activeMode, versusParent: true, rivalName });
          }
        });
      });
    };

    ov.addEventListener('click', (e) => { if (e.target === ov) { hapticTap(); closeAnyModal(ov); } });
    renderModal();
  }

  function openPlanClubModal() {
    const pNow = loadPetState();
    const cup = pNow.familyCup || { lenaWins: 0, parentWins: 0 };
    const ov = document.createElement('div');
    ov.className = 'sc-gm-mod-ov';
    ov.innerHTML = `
      <div class="sc-gm-mod" role="dialog" aria-label="Plan i Klub">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <h2 class="sc-txt" style="margin:0;font-size:1.05rem;">📅 Plan Dnia & Klub Rodzinny</h2>
          <button type="button" class="sc-gh-btn-sm sc-btn-blue" id="sc-plan-close"><span>✕</span></button>
        </div>
        ${buildAdventureCardHtml(activeMode)}
        ${weekend ? `<section class="kl-weekend-banner"><div><strong class="sc-txt" style="font-size:0.9rem;">Turniej Weekendowy: Rodzina vs Lena!</strong></div><span class="pill pill-g" style="border:2px solid #090d1f;background:#0f172a;color:#ffe84d;">Lena ${cup.lenaWins} : ${cup.parentWins} Rodzina</span></section>` : ''}
        ${buildFamilyCoopCardHtml(pNow)}
        ${buildWeeklyCalendarCardHtml(pNow, { compact: true })}
      </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#sc-plan-close')?.addEventListener('click', () => { hapticTap(); ov.remove(); });
    ov.addEventListener('click', (e) => { if (e.target === ov) { hapticTap(); ov.remove(); } });
    bindAdventureCard(ov, { onLaunch: (opts) => { ov.remove(); onLaunchGame?.(opts); }, onClaimed: () => { onStateChanged?.(); ov.remove(); onRefresh?.(); } });
    bindFamilyCoopCard(ov, { onClaimed: () => { onStateChanged?.(); ov.remove(); onRefresh?.(); } });
    bindWeeklyCalendarCard(ov, { onClaimed: () => { onStateChanged?.(); ov.remove(); onRefresh?.(); } });
  }

  bindModeSwitchBar(main, () => { hapticTap(); onRefresh?.(); });
  main.querySelector('#sc-gh-plan')?.addEventListener('click', () => { hapticTap(); openPlanClubModal(); });
  main.querySelector('#sc-gh-surprise')?.addEventListener('click', () => { hapticTap(); onPickSurprise?.(activeMode, pet, ui, cfg); });
  main.querySelectorAll('[data-gh-tab]').forEach((b) => b.addEventListener('click', () => {
    hapticTap();
    const id = b.dataset.ghTab;
    if (activeMode === 'patch') saveUiState({ lastPatchTab: id });
    else saveUiState({ lastIsland: id === 'all_rg' ? 'all_rg' : Number(id) });
    onRefresh?.();
  }));
  main.querySelectorAll('[data-open-game]').forEach((b) => b.addEventListener('click', () => {
    const g = GAMES_CATALOG.find((x) => x.id === b.dataset.openGame);
    if (g) { hapticTap(); openGameDetailModal(g); }
  }));

  return function destroy() {
    if (typeof railPrevCleanup === 'function') { try { railPrevCleanup(); } catch { /* ok */ } railPrevCleanup = null; }
    if (typeof modalCleanup === 'function') { try { modalCleanup(); } catch { /* ok */ } modalCleanup = null; }
  };
}
