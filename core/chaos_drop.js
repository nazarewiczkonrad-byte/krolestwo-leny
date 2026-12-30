/**
 * Królestwo Leny v14.0 — ☄️ CHAOS DROP (hit Brawl Stars 2026!)
 * Startuje od Bardzo Rzadkiego -> szansa na ULTRA! -> Rozszczepienie 1× / 2× / 4× / 8×!
 * Wyważona ekonomia: bez psucia długofalowej progresji. 100% cisza + delikatna haptyka.
 */

import { loadPetState, savePetState, consumePendingChaosDrop, addPokemonPack } from './petstate.js';
import { CHAOS_DROP_ODDS, CHAOS_SPLIT_ODDS, rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticPou, hapticChest } from './haptics.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function rollSingleChaosReward(tierId) {
  const r = Math.random();
  if (tierId === 'ultra') {
    if (r < 0.35) return { kind: 'pack', label: '🃏 PACZKA KART POKÉMON!' };
    if (r < 0.60) return { kind: 'emeralds', amount: 25, label: '💎 +25 Emeraldów' };
    if (r < 0.80) return { kind: 'coins', amount: 280, label: '🪙 +280 Monet' };
    return { kind: 'pp', amount: 150, label: '⚡ +150 Punktów Mocy' };
  }
  if (tierId === 'legendary') {
    if (r < 0.28) return { kind: 'card', minRarity: 'holo', label: '🃏 Karta Pokémon (Holo+)' };
    if (r < 0.54) return { kind: 'emeralds', amount: 15, label: '💎 +15 Emeraldów' };
    if (r < 0.78) return { kind: 'coins', amount: 180, label: '🪙 +180 Monet' };
    return { kind: 'pp', amount: 95, label: '⚡ +95 Punktów Mocy' };
  }
  if (tierId === 'mythic') {
    if (r < 0.20) return { kind: 'card', minRarity: 'common', label: '🃏 Karta Pokémon' };
    if (r < 0.45) return { kind: 'emeralds', amount: 8, label: '💎 +8 Emeraldów' };
    if (r < 0.74) return { kind: 'coins', amount: 110, label: '🪙 +110 Monet' };
    return { kind: 'pp', amount: 60, label: '⚡ +60 Punktów Mocy' };
  }
  if (tierId === 'epic') {
    if (r < 0.22) return { kind: 'emeralds', amount: 4, label: '💎 +4 Emeraldy' };
    if (r < 0.62) return { kind: 'coins', amount: 65, label: '🪙 +65 Monet' };
    return { kind: 'pp', amount: 35, label: '⚡ +35 Punktów Mocy' };
  }
  // super_rare
  if (r < 0.56) return { kind: 'coins', amount: 35, label: '🪙 +35 Monet' };
  return { kind: 'pp', amount: 18, label: '⚡ +18 Punktów Mocy' };
}

function applyChaosRewards(tierId, splitCount) {
  const results = [];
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
      results.push({ ico: '💎', text: `+${rw.amount} Emeraldów` });
    } else if (rw.kind === 'pack') {
      addPokemonPack(1);
      results.push({ ico: '📦', text: 'Paczka Kart Pokémon!' });
    } else if (rw.kind === 'card') {
      const pulled = grantRolledPokemonCard(rollOnePokemonCard(rw.minRarity));
      if (pulled) {
        results.push({
          ico: '🃏',
          text: pulled.isNew
            ? `NOWA: ${pulled.card.name}!`
            : `${pulled.card.name} (×${pulled.count} → +${pulled.dupCoins}🪙 +${pulled.dupPp}⚡)`
        });
      }
    }
  }
  return results;
}

function ensureChaosStyles() {
  if (document.getElementById('kl-ch-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-ch-styles';
  s.textContent = `
    .ch-ov { position:fixed; inset:0; z-index:10055; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:16px; color:#fff; background:radial-gradient(circle at 50% 42%, var(--ch-glow, #065f46) 0%, #07191a 58%, #040812 100%); }
    .ch-head { font-family:var(--sc-font,system-ui); font-weight:800; font-size:clamp(1.3rem,4vw,2rem); text-transform:uppercase; color:var(--ch-col, #34d399); text-shadow:0 3px 0 #090d1f; text-align:center; }
    .ch-orb { appearance:none; width:136px; height:136px; border-radius:36% 64% 48% 52% / 52% 40% 60% 48%; border:5px solid #090d1f; background:radial-gradient(circle at 35% 30%, #6ee7b7, var(--ch-col, #10b981) 52%, #064e3b 100%); box-shadow:0 0 38px var(--ch-col, #10b981), 0 10px 0 #090d1f; display:flex; align-items:center; justify-content:center; font-size:3.8rem; cursor:pointer; transition:transform 110ms cubic-bezier(.2,1.5,.4,1); }
    .ch-orb:active { transform:scale(0.88) rotate(-8deg); }
    .ch-orb.bump { transform:scale(1.16) rotate(6deg); }
    .ch-split-badge { padding:4px 14px; border-radius:999px; border:3px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.95rem; }
    .ch-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:8px; width:min(92vw, 600px); max-height:46vh; overflow-y:auto; }
    .ch-item { background:rgba(9,13,31,.82); border:2.5px solid var(--ch-col, #34d399); border-radius:12px; padding:8px 10px; display:flex; align-items:center; gap:7px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; }
    .ch-btn { appearance:none; border:3px solid #090d1f; border-radius:12px; padding:10px 22px; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.95rem; cursor:pointer; box-shadow:0 4px 0 #7c3b04; }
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

  function shownTierAtTap(t) {
    const idx = Math.min(finalIdx, Math.floor((t / maxTaps) * (finalIdx + 1)));
    return CHAOS_DROP_ODDS.find((o) => o.id === tierOrder[idx]) || CHAOS_DROP_ODDS[0];
  }

  function renderTap() {
    const vis = shownTierAtTap(taps);
    overlay.style.setProperty('--ch-col', vis.col);
    overlay.style.setProperty('--ch-glow', vis.col + '55');
    overlay.innerHTML = `
      <div class="ch-head">☄️ CHAOS DROP &bull; ${escapeHtml(vis.label)}</div>
      <button type="button" class="ch-orb" id="ch-orb">☄️</button>
      <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.9rem;color:#e2e8f0;">DOTKNIJ! (${taps}/${maxTaps})</div>`;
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
    const earned = applyChaosRewards(finalTier.id, split.count);
    if (isCloudConfigured()) syncPetState().catch(() => {});
    overlay.style.setProperty('--ch-col', finalTier.col);
    overlay.style.setProperty('--ch-glow', finalTier.col + '66');
    overlay.innerHTML = `
      <div class="ch-head">☄️ ${escapeHtml(finalTier.label)}!</div>
      ${split.count > 1 ? `<div class="ch-split-badge">💥 ROZSZCZEPIENIE ×${split.count}!</div>` : ''}
      <div class="ch-list">
        ${earned.map((e) => `<div class="ch-item"><span style="font-size:1.35rem;">${e.ico}</span><span>${escapeHtml(e.text)}</span></div>`).join('')}
      </div>
      <button type="button" class="ch-btn" id="ch-ok">SUPER! ODBIERZ</button>`;
    overlay.querySelector('#ch-ok')?.addEventListener('click', () => {
      hapticTap();
      overlay.remove();
      onComplete?.({ tier: finalTier, split: split.count, earned });
    });
  }

  renderTap();
  return true;
}
