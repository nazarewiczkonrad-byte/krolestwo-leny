/**
 * Królestwo Leny v18.2 — Pozioma Aleja Pucharów (1:1 jak Brawl Stars!)
 * - Dryfujące puszyste chmurki w tle nieba (pkt 2 z B)
 * - Przy odbiorze Monet / Mocy / Emeraldów: ZERO popupu! Rój ikon leci do górnych liczników, a kafelek się wygasza!
 * - Paczka, Gwiezdny Drop i Chaos Drop otwierają się NATYCHMIAST 1 kliknięciem!
 */

import {
  loadPetState, savePetState, getTotalTrophies,
  addDropShards, addChaosDrop, addPokemonPack
} from './petstate.js';
import { TROPHY_ROAD_MILESTONES } from './economy.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { openChaosDropModal } from './chaos_drop.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { loadCleanUiSprite } from './ui_sprites.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { openStarDropModal } from './drops.js';
import { flyCurrencyBurst, animateCountUp } from './ui_juice.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openPacksSequentially(count, onAllDone) {
  let left = Math.max(0, Math.round(Number(count) || 0));
  const next = () => {
    if (left <= 0) { onAllDone?.(); return; }
    left -= 1;
    const opened = openPokemonPackModal({ consumeInventory: true, onDone: next });
    if (!opened) onAllDone?.();
  };
  next();
}

function getWorldsList() {
  const seen = new Map();
  TROPHY_ROAD_MILESTONES.forEach((m, idx) => {
    if (!seen.has(m.world)) seen.set(m.world, { name: m.world, firstIdx: idx, trophies: m.trophies });
  });
  return [...seen.values()].map((w, i) => ({ ...w, num: i + 1 }));
}

export function getUnclaimedTrophyRoadCount(pet = loadPetState()) {
  const tot = getTotalTrophies(pet);
  const claimed = new Set(pet?.trophyRoadClaimed || []);
  return TROPHY_ROAD_MILESTONES.filter((m) => tot >= m.trophies && !claimed.has(m.trophies)).length;
}

export function claimTrophyRoadMilestone(trophiesTarget) {
  const t = Math.round(Number(trophiesTarget));
  const m = TROPHY_ROAD_MILESTONES.find((x) => x.trophies === t);
  if (!m) return null;
  const pet = loadPetState();
  const prev = { coins: pet.coins || 0, pp: pet.powerPoints || 0, emeralds: pet.emeralds || 0 };
  const total = getTotalTrophies(pet);
  if (total < m.trophies || (pet.trophyRoadClaimed || []).includes(m.trophies)) return null;

  pet.trophyRoadClaimed.push(m.trophies);
  if (m.coins) pet.coins = (pet.coins || 0) + m.coins;
  if (m.pp) pet.powerPoints = (pet.powerPoints || 0) + m.pp;
  if (m.emeralds) pet.emeralds = (pet.emeralds || 0) + m.emeralds;
  savePetState(pet, true);

  if (m.drop) addDropShards(7, { level: 7, stars: 3 });
  if (m.chaos) addChaosDrop(`tr_${m.trophies}`);
  if (m.pack) addPokemonPack(m.pack);

  return { milestone: m, prev, pet: loadPetState() };
}

function getMilestoneVisual(m) {
  if (m.chaos) return { sp: 'chaosDrop', label: 'CHAOS DROP', cls: 'chaos' };
  if (m.pack) return { sp: 'packBooster', label: m.pack > 1 ? `PACZKA ×${m.pack}` : 'PACZKA', cls: 'pack' };
  if (m.drop) return { sp: 'starrDrop', label: 'DROP', cls: 'drop' };
  if (m.emeralds) return { svg: 'gem', label: `${m.emeralds}`, cls: 'gem' };
  if (m.coins) return { svg: 'coin', label: `${m.coins}`, cls: 'coin' };
  return { svg: 'power', label: `${m.pp}`, cls: 'pp' };
}

function buildCloudsHtml() {
  return Array.from({ length: 8 }, (_, i) => {
    const top = 12 + (i % 4) * 18;
    const dur = 34 + (i % 3) * 14;
    const delay = -(i * 7.5);
    const scale = 0.75 + (i % 3) * 0.28;
    return `<div class="tr-cloud" style="top:${top}%;--cs:${scale};animation-duration:${dur}s;animation-delay:${delay}s;"></div>`;
  }).join('');
}

function ensureTrophyRoadStyles() {
  const old = document.getElementById('kl-tr-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-tr-styles';
  s.textContent = `
    .tr-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:linear-gradient(180deg, #1b3f94 0%, #3b7be0 38%, #cbe6ff 72%, #eef6ff 100%); overflow:hidden; }
    .tr-sky { position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:0; }
    .tr-cloud { position:absolute; left:-220px; width:160px; height:48px; border-radius:999px; background:rgba(255,255,255,.32); filter:blur(1px); animation:trCloudDrift linear infinite; }
    .tr-cloud::before, .tr-cloud::after { content:''; position:absolute; border-radius:50%; background:rgba(255,255,255,.36); }
    .tr-cloud::before { width:72px; height:72px; top:-26px; left:24px; }
    .tr-cloud::after { width:56px; height:56px; top:-18px; right:26px; }
    @keyframes trCloudDrift { 0%{transform:translateX(-40px) scale(var(--cs,1))} 100%{transform:translateX(calc(100vw + 280px)) scale(var(--cs,1))} }
    .tr-top { position:relative; z-index:3; flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(10,17,48,.92); border-bottom:3px solid #090d1f; }
    .tr-navbtn { appearance:none; width:38px; height:34px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 3px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .tr-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.98rem; text-transform:uppercase; color:#fff; text-shadow:0 2px 0 #090d1f; white-space:nowrap; display:inline-flex; align-items:center; gap:5px; }
    .tr-title span { color:#ffe84d; }
    .tr-currow { display:flex; align-items:center; gap:5px; }
    .tr-pill { display:inline-flex; align-items:center; gap:4px; height:28px; padding:0 8px; border-radius:8px; border:2px solid #090d1f; background:#101736; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.74rem; color:#ffe866; }
    .tr-pill.pp { color:#f5a3d4; } .tr-pill.em { color:#6ee7b7; }
    .tr-track-wrap { position:relative; z-index:2; flex:1 1 0%; display:flex; align-items:center; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; overscroll-behavior-x:contain; padding:18px 42px; touch-action:pan-x; }
    .tr-track { position:relative; display:flex; align-items:center; gap:26px; min-height:200px; padding-right:60px; }
    .tr-rail { position:absolute; left:0; right:0; top:50%; height:14px; transform:translateY(-50%); background:#1e293b; border:3px solid #090d1f; border-radius:999px; overflow:hidden; z-index:1; }
    .tr-rail-fill { height:100%; background:linear-gradient(90deg, #ffe84d, #fb923c, #4ade80); }
    .tr-node { position:relative; z-index:2; flex:0 0 112px; display:flex; flex-direction:column; align-items:center; gap:8px; }
    .tr-world-tag { position:absolute; top:-42px; white-space:nowrap; padding:2px 9px; border-radius:999px; border:2px solid #090d1f; background:#142254; color:#ffe866; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.62rem; }
    .tr-card { appearance:none; width:100%; min-height:98px; padding:8px 6px; border-radius:14px; border:3px solid #090d1f; background:linear-gradient(180deg,#263c7a,#142047); box-shadow:0 5px 0 #090d1f; color:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; cursor:pointer; transition:opacity .28s ease, filter .28s ease, transform .2s ease; }
    .tr-card.chaos { background:linear-gradient(180deg,#065f46,#022c22); border-color:#34d399; }
    .tr-card.pack { background:linear-gradient(180deg,#7c3aed,#3b0764); border-color:#facc15; }
    .tr-card.drop { background:linear-gradient(180deg,#db2777,#701a75); border-color:#f9a8d4; }
    .tr-card.ready { transform:translateY(-4px); box-shadow:0 0 0 3px #ffe84d, 0 8px 0 #090d1f; animation:bsBobDrop 1.2s ease-in-out infinite; }
    .tr-card.claimed { opacity:.55; filter:saturate(.6); animation:none; transform:none; }
    .tr-card-ico { height:46px; display:flex; align-items:center; justify-content:center; }
    .tr-card-ico img { height:46px; width:auto; max-width:62px; object-fit:contain; filter:drop-shadow(0 3px 4px rgba(0,0,0,.45)); }
    .tr-card-lbl { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; text-align:center; line-height:1.12; }
    .tr-dot { width:26px; height:26px; border-radius:50%; border:3px solid #090d1f; background:#475569; display:flex; align-items:center; justify-content:center; font-size:0.78rem; font-weight:900; color:#fff; }
    .tr-dot.reached { background:#4ade80; color:#052e16; }
    .tr-trp-lbl { padding:2px 8px; border-radius:8px; background:rgba(9,13,31,.88); color:#ffe84d; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; display:inline-flex; align-items:center; gap:4px; }
    .tr-bottom { position:relative; z-index:3; flex:0 0 auto; display:flex; align-items:center; justify-content:flex-start; gap:7px; padding:7px max(22px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left)); background:rgba(10,17,48,.92); border-top:3px solid #090d1f; overflow-x:auto; -webkit-overflow-scrolling:touch; }
    .tr-wbtn { appearance:none; flex-shrink:0; display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:999px; border:2px solid #090d1f; background:#1e2958; color:#e2e8f0; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; cursor:pointer; }
    .tr-wbtn.active { background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; }
    @media (min-width: 980px) { .tr-bottom { justify-content:center; } }
    @media (max-width: 580px) { .tr-title-txt { display:none; } }
    @media (max-height: 430px) { .tr-track { min-height:172px; } .tr-card { min-height:86px; } .tr-card-ico, .tr-card-ico img { height:40px; } .tr-world-tag { top:-30px; } }
    @media (prefers-reduced-motion: reduce) { .tr-cloud { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

export function openTrophyRoad({ onChanged = null, onClose = null } = {}) {
  ensureTrophyRoadStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div');
  overlay.className = 'tr-ov';
  document.body.appendChild(overlay);
  const worlds = getWorldsList();
  const spriteUrls = {};
  let closed = false;

  const hydrateSprites = () => {
    ['chaosDrop', 'packBooster', 'starrDrop'].forEach((key) => {
      if (spriteUrls[key]) {
        overlay.querySelectorAll(`img[data-tr-sp="${key}"]`).forEach((el) => { el.src = spriteUrls[key]; });
        return;
      }
      loadCleanUiSprite(key, 260).then((sp) => {
        if (closed || !sp?.url) return;
        spriteUrls[key] = sp.url;
        overlay.querySelectorAll(`img[data-tr-sp="${key}"]`).forEach((el) => { el.src = sp.url; });
      });
    });
  };

  const finishClose = () => { closed = true; overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render(scrollToIdx = null) {
    const pet = loadPetState();
    const total = getTotalTrophies(pet);
    const claimed = new Set(pet.trophyRoadClaimed || []);
    const lastWorldByIdx = new Map();
    worlds.forEach((w) => lastWorldByIdx.set(w.firstIdx, w.name));

    let reachedCount = 0;
    let firstActionIdx = -1;
    TROPHY_ROAD_MILESTONES.forEach((m, i) => {
      if (total >= m.trophies) {
        reachedCount = i + 1;
        if (!claimed.has(m.trophies) && firstActionIdx < 0) firstActionIdx = i;
      }
    });
    const nextIdx = Math.min(TROPHY_ROAD_MILESTONES.length - 1, reachedCount);
    const fillPct = Math.round((reachedCount / TROPHY_ROAD_MILESTONES.length) * 100);

    overlay.innerHTML = `
      <div class="tr-sky">${buildCloudsHtml()}</div>
      <div class="tr-top">
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="tr-navbtn" id="tr-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
          <div class="tr-title">${brawlIcon('trophy', 19)} <span class="tr-title-txt">ALEJA PUCHARÓW</span> <span>${total}</span></div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <div class="tr-currow">
            <div class="tr-pill pp" id="tr-pill-pp">${brawlIcon('power', 14)} <span id="tr-val-pp">${pet.powerPoints || 0}</span></div>
            <div class="tr-pill" id="tr-pill-coin">${brawlIcon('coin', 14)} <span id="tr-val-coin">${pet.coins || 0}</span></div>
            <div class="tr-pill em" id="tr-pill-gem">${brawlIcon('gem', 14)} <span id="tr-val-gem">${pet.emeralds || 0}</span></div>
          </div>
          <button type="button" class="tr-navbtn" id="tr-home" aria-label="Lobby">${brawlIcon('home', 19)}</button>
        </div>
      </div>
      <div class="tr-track-wrap" id="tr-wrap">
        <div class="tr-track">
          <div class="tr-rail"><div class="tr-rail-fill" style="width:${fillPct}%;"></div></div>
          ${TROPHY_ROAD_MILESTONES.map((m, idx) => {
            const isClaimed = claimed.has(m.trophies);
            const isReady = total >= m.trophies && !isClaimed;
            const vis = getMilestoneVisual(m);
            const icoHtml = vis.sp
              ? `<img data-tr-sp="${vis.sp}" src="${spriteUrls[vis.sp] || `./assets/ui/${vis.sp === 'chaosDrop' ? 'chaos_drop' : (vis.sp === 'packBooster' ? 'pack_booster' : 'starr_drop')}.png`}" alt="" />`
              : brawlIcon(vis.svg, 38);
            const wTag = lastWorldByIdx.get(idx);
            return `
              <div class="tr-node" data-idx="${idx}">
                ${wTag ? `<div class="tr-world-tag">${escapeHtml(wTag)}</div>` : ''}
                <button type="button" class="tr-card ${vis.cls} ${isReady ? 'ready' : ''} ${isClaimed ? 'claimed' : ''}" data-claim-tr="${m.trophies}">
                  <span class="tr-card-ico">${icoHtml}</span>
                  <span class="tr-card-lbl">${isClaimed ? '✓ ODEBRANO' : (isReady ? 'ODBIERZ!' : vis.label)}</span>
                </button>
                <div class="tr-dot ${total >= m.trophies ? 'reached' : ''}">${isClaimed ? '✓' : (total >= m.trophies ? '!' : '')}</div>
                <div class="tr-trp-lbl">${brawlIcon('trophy', 13)} ${m.trophies}</div>
              </div>`;
          }).join('')}
        </div>
      </div>
      <div class="tr-bottom">
        ${worlds.map((w) => `<button type="button" class="tr-wbtn ${total >= w.trophies ? 'active' : ''}" data-jump="${w.firstIdx}">${w.num}. ${escapeHtml(w.name)}</button>`).join('')}
      </div>`;

    hydrateSprites();

    overlay.querySelector('#tr-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#tr-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });

    const wrap = overlay.querySelector('#tr-wrap');
    const targetIdx = scrollToIdx !== null ? scrollToIdx : (firstActionIdx >= 0 ? firstActionIdx : nextIdx);
    const targetEl = overlay.querySelector(`.tr-node[data-idx="${targetIdx}"]`);
    if (wrap && targetEl) {
      window.requestAnimationFrame(() => {
        wrap.scrollLeft = Math.max(0, targetEl.offsetLeft - wrap.clientWidth * 0.35);
      });
    }

    overlay.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => {
      hapticTap();
      const idx = Number(b.dataset.jump) || 0;
      const el = overlay.querySelector(`.tr-node[data-idx="${idx}"]`);
      if (wrap && el) wrap.scrollTo({ left: Math.max(0, el.offsetLeft - 36), behavior: 'smooth' });
    }));

    overlay.querySelectorAll('[data-claim-tr]').forEach((b) => b.addEventListener('click', () => {
      const val = Number(b.dataset.claimTr);
      const res = claimTrophyRoadMilestone(val);
      if (!res) { hapticTap(); return; }
      hapticChest();
      if (isCloudConfigured()) syncPetState().catch(() => {});
      onChanged?.();

      const m = res.milestone;
      if (m.chaos) {
        const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(targetIdx); } });
        if (opened) return;
      }
      if (m.pack) {
        openPacksSequentially(m.pack, () => { onChanged?.(); render(targetIdx); });
        return;
      }
      if (m.drop) {
        openStarDropModal({ onComplete: () => { onChanged?.(); render(targetIdx); } });
        return;
      }

      // Waluty: ZERO popupu! Natychmiastowe wygaszenie kafelka + przesypanie ikon do licznika u góry!
      b.classList.remove('ready');
      b.classList.add('claimed');
      const lbl = b.querySelector('.tr-card-lbl');
      if (lbl) lbl.textContent = '✓ ODEBRANO';
      const dot = b.parentElement?.querySelector('.tr-dot');
      if (dot) dot.textContent = '✓';

      const kind = m.emeralds ? 'gem' : (m.coins ? 'coin' : 'power');
      const toEl = overlay.querySelector(m.emeralds ? '#tr-pill-gem' : (m.coins ? '#tr-pill-coin' : '#tr-pill-pp'));
      const numEl = overlay.querySelector(m.emeralds ? '#tr-val-gem' : (m.coins ? '#tr-val-coin' : '#tr-val-pp'));
      const prevVal = m.emeralds ? res.prev.emeralds : (m.coins ? res.prev.coins : res.prev.pp);
      const nextVal = m.emeralds ? res.pet.emeralds : (m.coins ? res.pet.coins : res.pet.powerPoints);

      flyCurrencyBurst({
        fromEl: b, toEl, kind, count: 9,
        onArrived: () => { animateCountUp(numEl, prevVal, nextVal); }
      });
    }));
  }

  render();
}