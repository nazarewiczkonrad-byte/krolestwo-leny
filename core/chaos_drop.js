/**
 * Królestwo Leny v17.1 — ☄️ CHAOS DROP (hit Brawl Stars 2026!)
 * Promienie + błysk eksplozji + wektorowa ikona + bezpośrednie otwieranie Paczek Pokémon!
 * Startuje od Bardzo Rzadkiego -> szansa na ULTRA! -> Rozszczepienie 1× / 2× / 4× / 8×!
 */

import { loadPetState, savePetState, consumePendingChaosDrop, addPokemonPack } from './petstate.js';
import { CHAOS_DROP_ODDS, CHAOS_SPLIT_ODDS, rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { fmtEmeralds } from './drops.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticPou, hapticChest } from './haptics.js';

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

function rollSingleChaosReward(tierId) {
  const r = Math.random();
  if (tierId === 'ultra') {
    if (r < 0.35) return { kind: 'pack', label: 'PACZKA KART POKÉMON!' };
    if (r < 0.60) return { kind: 'emeralds', amount: 25 };
    if (r < 0.80) return { kind: 'coins', amount: 280 };
    return { kind: 'pp', amount: 150 };
  }
  if (tierId === 'legendary') {
    if (r < 0.28) return { kind: 'card', minRarity: 'holo' };
    if (r < 0.54) return { kind: 'emeralds', amount: 15 };
    if (r < 0.78) return { kind: 'coins', amount: 180 };
    return { kind: 'pp', amount: 95 };
  }
  if (tierId === 'mythic') {
    if (r < 0.20) return { kind: 'card', minRarity: 'common' };
    if (r < 0.45) return { kind: 'emeralds', amount: 8 };
    if (r < 0.74) return { kind: 'coins', amount: 110 };
    return { kind: 'pp', amount: 60 };
  }
  if (tierId === 'epic') {
    if (r < 0.22) return { kind: 'emeralds', amount: 4 };
    if (r < 0.62) return { kind: 'coins', amount: 65 };
    return { kind: 'pp', amount: 35 };
  }
  // super_rare
  if (r < 0.56) return { kind: 'coins', amount: 35 };
  return { kind: 'pp', amount: 18 };
}

function applyChaosRewards(tierId, splitCount) {
  const results = [];
  let packsWon = 0;
  for (let i = 0; i < splitCount; i += 1) {
    const rw = rollSingleChaosReward(tierId);
    if (rw.kind === 'coins') {
      const p = loadPetState(); p.coins = (p.coins || 0) + rw.amount; savePetState(p, true);
      results.push({ ico: '🪙', text: `+${rw.amount} Monet` });
    } else if (rw.kind === 'pp') {
      const p = loadPetState(); p.powerPoints = (p.powerPoints || 0) + rw.amount; savePetState(p, true);
      results.push({ ico: '⚡', text: `+${rw.amount} Punktów Mocy` });
    } else if (rw.kind === 'emeralds') {
      const p = loadPetState(); p.emeralds = (p.emeralds || 0) + rw.amount; savePetState(p, true);
      results.push({ ico: '💎', text: `+${rw.amount} ${fmtEmeralds(rw.amount)}` });
    } else if (rw.kind === 'pack') {
      addPokemonPack(1);
      packsWon += 1;
      results.push({ ico: '📦', text: 'Paczka Kart Pokémon (2 NOWE!)' });
    } else if (rw.kind === 'card') {
      const pulled = grantRolledPokemonCard(rollOnePokemonCard(rw.minRarity));
      if (pulled) {
        if (pulled.jackpot) {
          results.push({ ico: '👑', text: 'Pełny Klaser → +250🪙 +120⚡' });
        } else if (pulled.isNew) {
          results.push({ ico: '🃏', text: `NOWA: ${pulled.card.name}!` });
        } else {
          results.push({ ico: '🃏', text: `${pulled.card.name} → +${pulled.dupCoins || 0}🪙 +${pulled.dupPp || 0}⚡` });
        }
      }
    }
  }
  return { results, packsWon };
}

function ensureChaosStyles() {
  const old = document.getElementById('kl-ch-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-ch-styles';
  s.textContent = `
    .ch-ov { position:fixed; inset:0; z-index:10055; overflow:hidden; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:16px; color:#fff; background:radial-gradient(circle at 50% 42%, var(--ch-glow, #065f46) 0%, #07191a 58%, #040812 100%); }
    .ch-rays { position:absolute; left:50%; top:50%; width:160vmax; height:160vmax; transform:translate(-50%,-50%); pointer-events:none; opacity:.22; background:repeating-conic-gradient(from 0deg, var(--ch-col,#34d399) 0deg 6deg, transparent 6deg 22deg); animation:chSpinRays 22s linear infinite; -webkit-mask-image:radial-gradient(circle, #000 0%, transparent 55%); mask-image:radial-gradient(circle, #000 0%, transparent 55%); }
    @keyframes chSpinRays { from { transform:translate(-50%,-50%) rotate(0deg); } to { transform:translate(-50%,-50%) rotate(360deg); } }
    .ch-flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; z-index:20; transition:opacity .28s ease-out; }
    .ch-flash.on { opacity:.88; transition:none; }
    .ch-head, .ch-orb, .ch-split-badge, .ch-list, .ch-btn, .ch-sub { position:relative; z-index:3; }
    .ch-head { font-family:var(--sc-font,system-ui); font-weight:800; font-size:clamp(1.25rem,3.8vw,1.9rem); text-transform:uppercase; color:var(--ch-col, #34d399); text-shadow:0 3px 0 #090d1f; text-align:center; }
    .ch-sub { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.9rem; color:#e2e8f0; text-shadow:0 2px 0 #090d1f; }
    .ch-orb { appearance:none; width:144px; height:144px; border-radius:36% 64% 48% 52% / 52% 40% 60% 48%; border:5px solid #090d1f; background:radial-gradient(circle at 35% 30%, #a7f3d0, var(--ch-col, #10b981) 52%, #064e3b 100%); box-shadow:0 0 44px var(--ch-col, #10b981), 0 10px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:transform 110ms cubic-bezier(.2,1.5,.4,1); animation:chOrbBob 1.5s ease-in-out infinite; }
    @keyframes chOrbBob { 0%,100% { transform:scale(1) rotate(0deg); } 50% { transform:scale(1.06) rotate(4deg); } }
    .ch-orb:active { animation:none; transform:scale(0.88) rotate(-8deg); }
    .ch-orb.bump { animation:none; transform:scale(1.2) rotate(8deg); }
    .ch-split-badge { padding:4px 16px; border-radius:999px; border:3px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; box-shadow:0 3px 0 #090d1f; }
    .ch-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:8px; width:min(92vw, 620px); max-height:46vh; overflow-y:auto; }
    .ch-item { background:rgba(9,13,31,.86); border:2.5px solid var(--ch-col, #34d399); border-radius:12px; padding:8px 10px; display:flex; align-items:center; gap:7px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; }
    .ch-btn { appearance:none; border:3px solid #090d1f; border-radius:12px; padding:10px 24px; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; cursor:pointer; box-shadow:0 4px 0 #7c3b04; }
    @media (prefers-reduced-motion: reduce) { .ch-rays, .ch-orb { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

export function openChaosDropModal({ onComplete = null } = {}) {
  const drop = consumePendingChaosDrop();
  if (!drop) return false;
  ensureChaosStyles();

  const finalTier = rollWeighted(CHAOS_DROP_ODDS);
  const split = rollWeighted(CHAOS_SPLIT_ODDS);
  const tierOrder = ['super_rare', 'epic', 'mythic', 'legendary', 'ultra'];
  const finalIdx = tierOrder.indexOf(finalTier.id);

  let taps = 0;
  const maxTaps = 3;
  const overlay = document.createElement('div');
  overlay.className = 'ch-ov';
  document.body.appendChild(overlay);

  const doFlash = () => {
    const fl = overlay.querySelector('.ch-flash');
    if (!fl) return;
    fl.classList.add('on');
    window.setTimeout(() => fl.classList.remove('on'), 60);
  };

  function shownTierAtTap(t) {
    const idx = Math.min(finalIdx, Math.floor((t / maxTaps) * (finalIdx + 1)));
    return CHAOS_DROP_ODDS.find((o) => o.id === tierOrder[idx]) || CHAOS_DROP_ODDS[0];
  }

  function renderTap() {
    const vis = shownTierAtTap(taps);
    overlay.style.setProperty('--ch-col', vis.col);
    overlay.style.setProperty('--ch-glow', vis.col + '55');
    overlay.innerHTML = `
      <div class="ch-rays"></div>
      <div class="ch-flash"></div>
      <div class="ch-head">CHAOS DROP &bull; ${escapeHtml(vis.label)}</div>
      <button type="button" class="ch-orb" id="ch-orb" aria-label="Otwórz Chaos Drop">${brawlIcon('chaos', 74)}</button>
      <div class="ch-sub">DOTKNIJ! (${taps}/${maxTaps})</div>`;
    const orb = overlay.querySelector('#ch-orb');
    orb?.addEventListener('click', () => {
      taps += 1;
      hapticPou();
      if (taps < maxTaps) {
        renderTap();
        overlay.querySelector('#ch-orb')?.classList.add('bump');
        window.setTimeout(() => overlay.querySelector('#ch-orb')?.classList.remove('bump'), 140);
      } else {
        reveal();
      }
    });
  }

  function reveal() {
    hapticChest();
    const { results, packsWon } = applyChaosRewards(finalTier.id, split.count);
    if (isCloudConfigured()) syncPetState().catch(() => {});
    overlay.style.setProperty('--ch-col', finalTier.col);
    overlay.style.setProperty('--ch-glow', finalTier.col + '66');
    const btnLbl = packsWon > 1
      ? `📦 OTWÓRZ PACZKI (×${packsWon})!`
      : (packsWon === 1 ? '📦 OTWÓRZ PACZKĘ!' : 'SUPER! ZBIERAM!');
    overlay.innerHTML = `
      <div class="ch-rays"></div>
      <div class="ch-flash"></div>
      <div class="ch-head">${escapeHtml(finalTier.label)}!</div>
      ${split.count > 1 ? `<div class="ch-split-badge">ROZSZCZEPIENIE ×${split.count}!</div>` : ''}
      <div class="ch-list">
        ${results.map((e) => `<div class="ch-item"><span style="font-size:1.35rem;">${e.ico}</span><span>${escapeHtml(e.text)}</span></div>`).join('')}
      </div>
      <button type="button" class="ch-btn" id="ch-ok">${btnLbl}</button>`;
    doFlash();
    overlay.querySelector('#ch-ok')?.addEventListener('click', () => {
      hapticTap();
      overlay.remove();
      if (packsWon > 0) {
        openPacksSequentially(packsWon, () => onComplete?.({ tier: finalTier, split: split.count, earned: results }));
        return;
      }
      onComplete?.({ tier: finalTier, split: split.count, earned: results });
    });
  }

  renderTap();
  return true;
}