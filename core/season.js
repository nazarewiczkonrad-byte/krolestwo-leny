/**
 * Królestwo Leny v18.2 — Pełnoekranowy Karnet Sezonowy 1..50 (1:1 jak Brawl Stars!)
 * - 1 próg = 1 CZYSTA nagroda!
 * - Przy odbiorze Monet / Mocy / Emeraldów: ZERO popupu! Rój ikon leci do górnych liczników!
 * - Paczka, Gwiezdny Drop, Chaos Drop i Bonus 50+ otwierają się NATYCHMIAST 1 kliknięciem!
 */

import {
  loadPetState, savePetState, addDropShards, addChaosDrop, addPokemonPack, DROP_SHARDS_NEEDED
} from './petstate.js';
import {
  SEASON_MAX_TIER, SEASON_TAIL_STEP_XP, calcSeasonPassProgress, getSeasonCumulativeXp
} from './economy.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { openChaosDropModal } from './chaos_drop.js';
import { openRewardRevealModal, openStarDropModal, fmtEmeralds } from './drops.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { loadCleanUiSprite } from './ui_sprites.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { flyCurrencyBurst, animateCountUp } from './ui_juice.js';

export const SEASON_STEP_XP = 100;

const SEASON_THEMES = Object.freeze({
  winter: {
    ico: '❄️', name: 'Sezon Zimowych Emeraldów', titleReward: 'Królowa Zimy', frameReward: 'frame_cosmic',
    bg: 'linear-gradient(180deg, #0b3a75 0%, #1668bd 45%, #092754 100%)',
    accent: '#7ae8ff', flakes: ['❄', '✦', '·', '✧'],
    cardBg: 'linear-gradient(180deg,#1c4e96,#0f2d63)', cardDone: 'rgba(15,45,99,0.72)'
  },
  spring: {
    ico: '🌸', name: 'Sezon Kwitnącej Sakury', titleReward: 'Czarodziejka Sakury', frameReward: 'frame_sakura',
    bg: 'linear-gradient(180deg, #701a75 0%, #be185d 48%, #4a044e 100%)',
    accent: '#ff9ed0', flakes: ['🌸', '✦', '·', '✿'],
    cardBg: 'linear-gradient(180deg,#9d174d,#500724)', cardDone: 'rgba(80,7,36,0.72)'
  },
  summer: {
    ico: '☀️', name: 'Sezon Kosmicznego Lata', titleReward: 'Słoneczna Bohaterka', frameReward: 'frame_gold',
    bg: 'linear-gradient(180deg, #0369a1 0%, #0ea5e9 50%, #0c4a6e 100%)',
    accent: '#ffe047', flakes: ['✦', '·', '✧', '★'],
    cardBg: 'linear-gradient(180deg,#0369a1,#0c3559)', cardDone: 'rgba(12,53,89,0.72)'
  },
  autumn: {
    ico: '🍂', name: 'Sezon Złotych Czarów', titleReward: 'Mistrzyni Czarów', frameReward: 'frame_emerald',
    bg: 'linear-gradient(180deg, #4c1d95 0%, #92400e 56%, #2e1065 100%)',
    accent: '#fbbf24', flakes: ['✦', '🍂', '·', '✧'],
    cardBg: 'linear-gradient(180deg,#6b21a8,#3b0764)', cardDone: 'rgba(59,7,100,0.72)'
  }
});

export const SEASON_TIERS = Object.freeze(Array.from({ length: SEASON_MAX_TIER }, (_, i) => {
  const lvl = i + 1;
  if (lvl === 50) return { lvl, sp: 'chaosDrop', label: 'CHAOS DROP', chaos: true };
  if (lvl === 49) return { lvl, svg: 'crown', label: 'TYTUŁ SEZONU', unlockTitle: true };
  if (lvl === 48) return { lvl, svg: 'card', label: 'RAMKA SEZONU', unlockFrame: true };
  if (lvl === 30) return { lvl, sp: 'chaosDrop', label: 'CHAOS DROP', chaos: true };
  if (lvl === 10 || lvl === 20 || lvl === 40) return { lvl, sp: 'packBooster', label: 'PACZKA KART', pack: 1 };
  if (lvl % 10 === 5) return { lvl, sp: 'starrDrop', label: 'GWIEZDNY DROP', drop: true, dropLvl: Math.min(9, 4 + Math.floor(lvl / 10)) };
  if (lvl === 12 || lvl === 36) return { lvl, ico: '❄️', label: 'TARCZA SERII', freeze: 1 };
  if (lvl === 8 || lvl === 16 || lvl === 24 || lvl === 32 || lvl === 44) {
    const emeralds = 10 + Math.floor(lvl / 4);
    return { lvl, svg: 'gem', label: `${emeralds} ${fmtEmeralds(emeralds)}`, emeralds };
  }
  if (lvl % 2 === 1) {
    const coins = 45 + Math.floor(lvl * 3.5);
    return { lvl, svg: 'coin', label: `+${coins} Monet`, coins };
  }
  const pp = 20 + Math.floor(lvl * 1.5);
  return { lvl, svg: 'power', label: `+${pp} Mocy`, pp };
}));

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

  const prev = { coins: pet.coins || 0, pp: pet.powerPoints || 0, emeralds: pet.emeralds || 0 };
  const info = getCurrentSeasonInfo();
  pet.seasonPass.claimed.push(t.lvl);
  const lines = [];
  if (t.coins) { pet.coins = (pet.coins || 0) + t.coins; lines.push(`+${t.coins} Monet`); }
  if (t.pp) { pet.powerPoints = (pet.powerPoints || 0) + t.pp; lines.push(`+${t.pp} Punktów Mocy`); }
  if (t.emeralds) { pet.emeralds = (pet.emeralds || 0) + t.emeralds; lines.push(`+${t.emeralds} ${fmtEmeralds(t.emeralds)}`); }
  if (t.freeze) { pet.streakFreezes = Math.min(3, (pet.streakFreezes || 0) + t.freeze); lines.push('❄️ +1 Tarcza Serii!'); }
  if (t.unlockFrame && !pet.playerCard.unlockedFrames.includes(info.frameReward)) {
    pet.playerCard.unlockedFrames.push(info.frameReward);
    lines.push('Odblokowano Ramkę Sezonową!');
  } else if (t.unlockFrame) {
    lines.push('Ramka Sezonowa odblokowana!');
  }
  if (t.unlockTitle && !pet.playerCard.unlockedTitles.includes(info.titleReward)) {
    pet.playerCard.unlockedTitles.push(info.titleReward);
    lines.push(`👑 Nowy Tytuł: „${info.titleReward}”!`);
  } else if (t.unlockTitle) {
    lines.push(`👑 Tytuł: „${info.titleReward}”!`);
  }
  savePetState(pet, true);

  if (t.drop) addDropShards(DROP_SHARDS_NEEDED, { level: t.dropLvl || 7, stars: 3 });
  if (t.chaos) addChaosDrop(`season_${t.lvl}`);
  if (t.pack) addPokemonPack(t.pack);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { tier: t, lines, prev, pet: loadPetState() };
}

function claimTailBonusDrop() {
  const pet = loadPetState(); const prog = getSeasonProgress(pet);
  if (prog.tailReady <= 0) return null;
  pet.seasonPass.tailClaimed = (pet.seasonPass.tailClaimed || 0) + 1;
  savePetState(pet, true);
  addDropShards(DROP_SHARDS_NEEDED, { level: 9, stars: 3 });
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { ok: true };
}

function ensureSeasonStyles() {
  const old = document.getElementById('kl-sf-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-sf-styles';
  s.textContent = `
    .sf-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; overflow:hidden; background:var(--sf-bg); }
    .sf-flakes { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; }
    .sf-flake { position:absolute; top:-28px; color:rgba(255,255,255,.55); text-shadow:0 0 8px rgba(186,230,253,.8); animation:sfFall linear infinite; }
    @keyframes sfFall { 0% { transform:translateY(-20px) rotate(0deg); opacity:0; } 12% { opacity:.85; } 88% { opacity:.65; } 100% { transform:translateY(112vh) rotate(160deg); opacity:0; } }
    .sf-top { position:relative; z-index:3; flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(7px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 7px max(12px,env(safe-area-inset-left)); background:rgba(8,18,46,.86); border-bottom:2.5px solid #090d1f; backdrop-filter:blur(4px); }
    .sf-navbtn { appearance:none; width:38px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; }
    .sf-head-mid { flex:1 1 auto; min-width:0; display:flex; align-items:center; gap:9px; flex-wrap:nowrap; }
    .sf-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.9rem; text-transform:uppercase; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:0 2px 0 #090d1f; }
    .sf-xpwrap { flex:0 1 180px; min-width:96px; display:flex; flex-direction:column; gap:2px; }
    .sf-xptxt { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.62rem; color:#ffe866; white-space:nowrap; }
    .sf-xpbar { width:100%; height:9px; border-radius:999px; background:#091026; border:1.5px solid #090d1f; overflow:hidden; }
    .sf-xpfill { height:100%; background:linear-gradient(90deg,#63f56e,#ffe84d); }
    .sf-currow { display:flex; align-items:center; gap:4px; flex-shrink:0; }
    .sf-pill { display:inline-flex; align-items:center; gap:3px; height:28px; padding:0 7px; border-radius:8px; border:2px solid #090d1f; background:#0c1433; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; color:#ffe866; }
    .sf-pill.pp { color:#f5a3d4; } .sf-pill.em { color:#6ee7b7; }
    .sf-body { position:relative; z-index:2; flex:1 1 0%; min-height:0; display:flex; align-items:center; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; overscroll-behavior-x:contain; touch-action:pan-x; padding:12px max(18px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left)); }
    .sf-track { position:relative; display:flex; align-items:stretch; gap:12px; padding:6px 24px 6px 6px; min-width:max-content; height:min(238px, 68vh); }
    .sf-rail { position:absolute; left:0; right:0; bottom:18px; height:9px; background:#091026; border:2px solid #090d1f; border-radius:999px; z-index:0; }
    .sf-node { position:relative; z-index:1; width:112px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:8px; touch-action:pan-x; }
    .sf-card { width:100%; flex:1 1 0%; min-height:0; border:2.5px solid #090d1f; border-radius:14px; padding:10px 7px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:4px; box-shadow:0 5px 0 rgba(9,13,31,.85), inset 0 2px 0 rgba(255,255,255,.22); background:var(--sf-card); touch-action:pan-x; transition:opacity .28s ease, background .28s ease; }
    .sf-card.ready { border-color:#ffe84d; box-shadow:0 0 0 2px #ffe84d, 0 5px 0 #090d1f, 0 0 18px rgba(255,232,77,.45); }
    .sf-card.done { opacity:.68; background:var(--sf-done); }
    .sf-card.chaos { background:linear-gradient(180deg,#059669,#064e3b); border-color:#6ee7b7; }
    .sf-card.pack { background:linear-gradient(180deg,#7c3aed,#4c1d95); border-color:#facc15; }
    .sf-card.drop { background:linear-gradient(180deg,#db2777,#701a75); border-color:#f9a8d4; }
    .sf-ico { height:50px; display:flex; align-items:center; justify-content:center; font-size:2rem; }
    .sf-ico img { height:48px; width:auto; max-width:64px; object-fit:contain; filter:drop-shadow(0 3px 5px rgba(0,0,0,.42)); }
    .sf-lbl { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; color:#fff; line-height:1.12; text-shadow:0 1.5px 0 #090d1f; }
    .sf-btn { appearance:none; width:100%; padding:5px 4px; border-radius:8px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; cursor:pointer; box-shadow:0 2.5px 0 #7c3b04; }
    .sf-sub { font-size:0.64rem; color:#dbeafe; font-weight:800; opacity:.85; }
    .sf-num { min-width:32px; height:24px; padding:0 8px; border-radius:999px; border:2px solid #090d1f; background:#14224a; color:#bae6fd; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.72rem; display:inline-flex; align-items:center; justify-content:center; }
    .sf-num.reached { background:#ffe84d; color:#090d1f; }
    .sf-foot { position:relative; z-index:2; flex:0 0 auto; text-align:center; padding:0 12px max(6px,env(safe-area-inset-bottom)); font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.68rem; color:#dbeafe; text-shadow:0 1px 0 #090d1f; }
    @media (max-width: 700px) { .sf-title { display:none; } }
    @media (max-height: 400px) { .sf-track { height:198px; } .sf-ico, .sf-ico img { height:40px; } }
    @media (prefers-reduced-motion: reduce) { .sf-flake { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

function buildFlakesHtml(info) {
  const icons = info.flakes || ['❄', '✦', '·'];
  return Array.from({ length: 24 }, (_, i) => {
    const left = (i * 4.3 + (i % 3) * 1.9) % 98;
    const dur = 8 + (i % 6) * 2.1;
    const delay = -((i * 1.3) % 10);
    const size = 10 + (i % 4) * 5;
    return `<span class="sf-flake" style="left:${left.toFixed(1)}%;font-size:${size}px;animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s;">${icons[i % icons.length]}</span>`;
  }).join('');
}

const RAW_SP_PATHS = Object.freeze({
  chaosDrop: './assets/ui/chaos_drop.png',
  packBooster: './assets/ui/pack_booster.png',
  starrDrop: './assets/ui/starr_drop.png'
});

export function openSeasonPassOverlay({ onChanged = null, onClose = null } = {}) {
  ensureSeasonStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div');
  overlay.className = 'sf-ov';
  document.body.appendChild(overlay);
  const spriteUrls = {};
  let closed = false;

  const hydrateSprites = () => {
    Object.keys(RAW_SP_PATHS).forEach((key) => {
      if (spriteUrls[key]) {
        overlay.querySelectorAll(`img[data-sf-sp="${key}"]`).forEach((el) => { el.src = spriteUrls[key]; });
        return;
      }
      loadCleanUiSprite(key, 260).then((sp) => {
        if (closed || !sp?.url) return;
        spriteUrls[key] = sp.url;
        overlay.querySelectorAll(`img[data-sf-sp="${key}"]`).forEach((el) => { el.src = sp.url; });
      });
    });
  };

  const finishClose = () => { closed = true; overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render(scrollKeep = null) {
    const pet = loadPetState();
    const info = getCurrentSeasonInfo();
    const prog = getSeasonProgress(pet);

    overlay.style.setProperty('--sf-bg', info.bg);
    overlay.style.setProperty('--sf-card', info.cardBg);
    overlay.style.setProperty('--sf-done', info.cardDone);

    const firstReady = SEASON_TIERS.find((t) => prog.tier >= t.lvl && !prog.claimed.includes(t.lvl));
    const focusLvl = firstReady ? firstReady.lvl : Math.min(SEASON_MAX_TIER, Math.max(1, prog.tier + 1));

    const tailHtml = `
      <div class="sf-node">
        <div class="sf-card drop ${prog.tailReady > 0 ? 'ready' : ''}">
          <div class="sf-ico"><img data-sf-sp="starrDrop" src="${spriteUrls.starrDrop || RAW_SP_PATHS.starrDrop}" alt="" /></div>
          <div class="sf-lbl">GWIEZDNY<br/>DROP</div>
          ${prog.tailReady > 0
            ? `<button type="button" class="sf-btn" id="sf-claim-tail">ODBIERZ ×${prog.tailReady}</button>`
            : `<span class="sf-sub">Co ${SEASON_TAIL_STEP_XP} XP</span>`}
        </div>
        <div class="sf-num ${prog.tier >= SEASON_MAX_TIER ? 'reached' : ''}">50+</div>
      </div>`;

    overlay.innerHTML = `
      <div class="sf-flakes">${buildFlakesHtml(info)}</div>
      <div class="sf-top">
        <button type="button" class="sf-navbtn" id="sf-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="sf-head-mid">
          <div class="sf-title">${info.ico} ${info.name}</div>
          <div class="sf-xpwrap">
            <div class="sf-xptxt">Próg ${prog.tier}/${SEASON_MAX_TIER} &bull; ${prog.inTierXp}/${prog.neededXp} XP</div>
            <div class="sf-xpbar"><div class="sf-xpfill" style="width:${prog.pct}%;"></div></div>
          </div>
        </div>
        <div class="sf-currow">
          <div class="sf-pill pp" id="sf-pill-pp">${brawlIcon('power', 14)} <span id="sf-val-pp">${pet.powerPoints || 0}</span></div>
          <div class="sf-pill" id="sf-pill-coin">${brawlIcon('coin', 14)} <span id="sf-val-coin">${pet.coins || 0}</span></div>
          <div class="sf-pill em" id="sf-pill-gem">${brawlIcon('gem', 14)} <span id="sf-val-gem">${pet.emeralds || 0}</span></div>
        </div>
        <button type="button" class="sf-navbtn" id="sf-home" aria-label="Lobby">${brawlIcon('home', 19)}</button>
      </div>
      <div class="sf-body" id="sf-scroll">
        <div class="sf-track">
          <div class="sf-rail"></div>
          ${SEASON_TIERS.map((t) => {
            const done = prog.claimed.includes(t.lvl);
            const ready = !done && prog.tier >= t.lvl;
            const needCum = getSeasonCumulativeXp(t.lvl);
            const iconHtml = t.sp
              ? `<img data-sf-sp="${t.sp}" src="${spriteUrls[t.sp] || RAW_SP_PATHS[t.sp]}" alt="" />`
              : (t.svg ? brawlIcon(t.svg, 38) : (t.ico || '⭐'));
            const cls = t.chaos ? 'chaos' : (t.pack ? 'pack' : (t.drop ? 'drop' : ''));
            return `<div class="sf-node" data-slvl="${t.lvl}">
              <div class="sf-card ${cls} ${done ? 'done' : (ready ? 'ready' : '')}">
                <div class="sf-ico">${iconHtml}</div>
                <div class="sf-lbl">${t.label}</div>
                ${done ? '<span class="sf-sub" style="color:#4ade80;">✓ Odebrano</span>'
                  : (ready ? `<button type="button" class="sf-btn" data-sea-claim="${t.lvl}">ODBIERZ!</button>`
                    : `<span class="sf-sub">${needCum} XP</span>`)}
              </div>
              <div class="sf-num ${prog.tier >= t.lvl ? 'reached' : ''}">${t.lvl}</div>
            </div>`;
          }).join('')}
          ${tailHtml}
        </div>
      </div>
      <div class="sf-foot">Poz. 30 i 50: Chaos Drop &bull; Poz. 10, 20, 40: Paczka Kart Pokémon &bull; Poz. 49: Tytuł „${info.titleReward}”</div>`;

    hydrateSprites();

    const scrollEl = overlay.querySelector('#sf-scroll');
    if (scrollEl) {
      window.requestAnimationFrame(() => {
        if (scrollKeep !== null) { scrollEl.scrollLeft = scrollKeep; return; }
        const target = overlay.querySelector(`.sf-node[data-slvl="${focusLvl}"]`);
        if (target) scrollEl.scrollLeft = Math.max(0, target.offsetLeft - scrollEl.clientWidth * 0.28);
      });
    }

    overlay.querySelector('#sf-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#sf-home')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelectorAll('[data-sea-claim]').forEach((b) => b.addEventListener('click', () => {
      const keep = scrollEl?.scrollLeft || 0;
      const res = claimSeasonTier(Number(b.dataset.seaClaim)); if (!res) return;
      hapticChest(); onChanged?.();

      const t = res.tier;
      if (t.chaos) {
        const opened = openChaosDropModal({ onComplete: () => { onChanged?.(); render(keep); } });
        if (opened) return;
      }
      if (t.pack) {
        const opened = openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(keep); } });
        if (opened) return;
      }
      if (t.drop) {
        openStarDropModal({ onComplete: () => { onChanged?.(); render(keep); } });
        return;
      }

      // Waluty: ZERO popupu! Od razu przelot ikon do góry + wygaszenie progu!
      if (t.coins || t.pp || t.emeralds) {
        const cardEl = b.closest('.sf-card');
        cardEl?.classList.remove('ready');
        cardEl?.classList.add('done');
        b.outerHTML = '<span class="sf-sub" style="color:#4ade80;">✓ Odebrano</span>';

        const kind = t.emeralds ? 'gem' : (t.coins ? 'coin' : 'power');
        const toEl = overlay.querySelector(t.emeralds ? '#sf-pill-gem' : (t.coins ? '#sf-pill-coin' : '#sf-pill-pp'));
        const numEl = overlay.querySelector(t.emeralds ? '#sf-val-gem' : (t.coins ? '#sf-val-coin' : '#sf-val-pp'));
        const prevVal = t.emeralds ? res.prev.emeralds : (t.coins ? res.prev.coins : res.prev.pp);
        const nextVal = t.emeralds ? res.pet.emeralds : (t.coins ? res.pet.coins : res.pet.powerPoints);

        flyCurrencyBurst({
          fromEl: cardEl || b, toEl, kind, count: 9,
          onArrived: () => { animateCountUp(numEl, prevVal, nextVal); }
        });
        return;
      }

      openRewardRevealModal({
        title: `KARNET — POZIOM ${t.lvl}!`,
        icon: t.unlockTitle ? '👑' : (t.freeze ? '❄️' : '🖼️'),
        lines: res.lines,
        onClose: () => render(keep)
      });
    }));
    overlay.querySelector('#sf-claim-tail')?.addEventListener('click', () => {
      const keep = scrollEl?.scrollLeft || 0;
      const res = claimTailBonusDrop(); if (!res) return;
      hapticChest(); onChanged?.();
      openStarDropModal({ onComplete: () => { onChanged?.(); render(keep); } });
    });
  }

  render();
}

export function renderSeasonPassSection(hostEl, { onClaimed } = {}) {
  if (!hostEl) return;
  const info = getCurrentSeasonInfo();
  const prog = getSeasonProgress();
  hostEl.innerHTML = `<div style="text-align:center;padding:18px;border-radius:16px;background:${info.bg};border:2.5px solid #090d1f;">
    <div style="font-size:2.4rem;">${info.ico}</div>
    <h3 class="sc-txt" style="margin:6px 0;">${info.name} — Próg ${prog.tier}/${SEASON_MAX_TIER}</h3>
    <button type="button" class="sc-btn-yellow" id="sf-open-full" style="padding:10px 22px;cursor:pointer;">OTWÓRZ PEŁNY KARNET</button>
  </div>`;
  hostEl.querySelector('#sf-open-full')?.addEventListener('click', () => {
    hapticTap();
    openSeasonPassOverlay({ onChanged: onClaimed, onClose: onClaimed });
  });
}