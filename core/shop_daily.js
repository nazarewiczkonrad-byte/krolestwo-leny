/**
 * Królestwo Leny v14.1 — SKLEP DNIA (Brawl Stars 2026 × Karty Pokémon)
 * 1 darmowy drobiazg dziennie + limitowane oferty 1x/dzień (rotacja wg daty YYYY-MM-DD)
 * Zbalansowana ekonomia: zero łatwego farmienia, zero prawdziwych pieniędzy!
 */

import { loadPetState, savePetState, addPokemonPack } from './petstate.js';
import {
  POKEMON_CARDS_CATALOG, TYPE_BADGE_MAP, getPokemonRarityMeta, grantRolledPokemonCard
} from './pokemon_cards.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { openRewardRevealModal } from './drops.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hashDateKey(dateStr = '') {
  let h = 0;
  for (let i = 0; i < dateStr.length; i += 1) h = ((h * 31) + dateStr.charCodeAt(i)) >>> 0;
  return h;
}

export function getDailyShopOffers(pet = loadPetState()) {
  const dateKey = pet?.shopDaily?.date || new Date().toISOString().slice(0, 10);
  const bought = new Set(pet?.shopDaily?.bought || []);
  const seed = hashDateKey(dateKey);

  // Darmowy drobiazg dnia (naprzemiennie Monety / Punkty Mocy)
  const freeIsPp = (seed % 2) === 1;
  const freeOffer = {
    id: 'free_gift',
    kind: 'free',
    title: 'DARMOWY PREZENT',
    subtitle: freeIsPp ? '+10 Punktów Mocy' : '+15 Monet',
    ico: freeIsPp ? '⚡' : '🪙',
    currency: 'free',
    price: 0,
    reward: freeIsPp ? { pp: 10 } : { coins: 15 },
    bought: bought.has('free_gift'),
    accent: '#4ade80'
  };

  // Karta Dnia (wyłącznie common lub holo — rzadkie karty trzeba zdobyć w paczkach/dropach!)
  const pool = POKEMON_CARDS_CATALOG.filter((c) => c.rarity === 'common' || c.rarity === 'holo');
  const dailyCard = pool[seed % Math.max(1, pool.length)] || POKEMON_CARDS_CATALOG[0];
  const cardPrice = dailyCard.rarity === 'holo' ? 180 : 90;
  const cardRar = getPokemonRarityMeta(dailyCard.rarity);
  const ownedCount = pet?.pokemonCards?.owned?.[dailyCard.id] || 0;

  return [
    freeOffer,
    {
      id: 'pp_for_coins',
      kind: 'pp',
      title: 'PUNKTY MOCY ×30',
      subtitle: 'Do ulepszeń Mocy 1–11',
      ico: '⚡',
      currency: 'coins',
      price: 70,
      reward: { pp: 30 },
      bought: bought.has('pp_for_coins'),
      accent: '#c084fc'
    },
    {
      id: 'daily_card',
      kind: 'card',
      title: dailyCard.name.toUpperCase(),
      subtitle: `${cardRar.label}${ownedCount > 0 ? ` • masz ×${ownedCount}` : ' • NOWA!'}`,
      card: dailyCard,
      ico: '🃏',
      currency: 'coins',
      price: cardPrice,
      reward: { cardId: dailyCard.id },
      bought: bought.has('daily_card'),
      accent: cardRar.col
    },
    {
      id: 'pack_for_gems',
      kind: 'pack',
      title: 'PACZKA 3 KART',
      subtitle: 'Min. 1× HOLO gwarantowane!',
      ico: '📦',
      currency: 'emeralds',
      price: 45,
      reward: { pack: 1 },
      bought: bought.has('pack_for_gems'),
      accent: '#ffe84d'
    },
    {
      id: 'coins_for_gems',
      kind: 'coins',
      title: 'MONETY ×150',
      subtitle: 'Na sztuczki i ulepszenia',
      ico: '🪙',
      currency: 'emeralds',
      price: 20,
      reward: { coins: 150 },
      bought: bought.has('coins_for_gems'),
      accent: '#fbbf24'
    }
  ];
}

export function hasUnclaimedFreeShopGift(pet = loadPetState()) {
  const bought = pet?.shopDaily?.bought || [];
  return !bought.includes('free_gift');
}

export function buyDailyShopOffer(offerId) {
  const pet = loadPetState();
  const offers = getDailyShopOffers(pet);
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, reason: 'not_found' };
  if (offer.bought) return { ok: false, reason: 'already_bought' };

  if (offer.currency === 'coins' && (pet.coins || 0) < offer.price) return { ok: false, reason: 'no_coins' };
  if (offer.currency === 'emeralds' && (pet.emeralds || 0) < offer.price) return { ok: false, reason: 'no_emeralds' };

  if (offer.currency === 'coins') pet.coins -= offer.price;
  if (offer.currency === 'emeralds') pet.emeralds -= offer.price;
  if (!pet.shopDaily.bought.includes(offer.id)) pet.shopDaily.bought.push(offer.id);

  const lines = [];
  if (offer.reward.coins) { pet.coins = (pet.coins || 0) + offer.reward.coins; lines.push(`🪙 +${offer.reward.coins} Monet`); }
  if (offer.reward.pp) { pet.powerPoints = (pet.powerPoints || 0) + offer.reward.pp; lines.push(`⚡ +${offer.reward.pp} Punktów Mocy`); }
  savePetState(pet, true);

  if (offer.reward.pack) {
    addPokemonPack(offer.reward.pack);
    lines.push('📦 +1 Paczka Kart Pokémon (otwórz w KARTY!)');
  }
  if (offer.reward.cardId && offer.card) {
    const pulled = grantRolledPokemonCard(offer.card);
    if (pulled) {
      lines.push(pulled.isNew
        ? `🃏 Nowa karta w Klaserze: ${pulled.card.name}!`
        : `🃏 Duplikat ×${pulled.count} → +${pulled.dupCoins}🪙 +${pulled.dupPp}⚡`);
    }
  }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { ok: true, offer, lines, pet: loadPetState() };
}

function ensureShopStyles() {
  if (document.getElementById('kl-sd-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-sd-styles';
  s.textContent = `
    .sd-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 22%, #b45309 0%, #451a03 55%, #1c0b04 100%); overflow:hidden; }
    .sd-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(12,10,24,.92); border-bottom:3px solid #090d1f; }
    .sd-navbtn { appearance:none; width:40px; height:36px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 3px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .sd-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.08rem; text-transform:uppercase; color:#ffe84d; text-shadow:0 2px 0 #090d1f; }
    .sd-currow { display:flex; align-items:center; gap:5px; }
    .sd-pill { display:inline-flex; align-items:center; gap:4px; height:30px; padding:0 9px; border-radius:8px; border:2px solid #090d1f; background:#0c1433; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; color:#ffe866; }
    .sd-pill.pp { color:#f0abfc; } .sd-pill.em { color:#6ee7b7; }
    .sd-body { flex:1 1 0%; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; display:flex; align-items:center; justify-content:center; gap:12px; padding:12px max(14px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); touch-action:pan-x; }
    .sd-card { flex:0 0 156px; height:min(74vh, 250px); background:linear-gradient(180deg,#1e3a8a,#0f172a); border:3px solid var(--sd-col,#ffe84d); border-radius:16px; padding:10px 9px; box-shadow:0 6px 0 #090d1f; display:flex; flex-direction:column; align-items:center; justify-content:space-between; text-align:center; gap:6px; position:relative; }
    .sd-card.free { background:linear-gradient(180deg,#15803d,#052e16); }
    .sd-card.bought { opacity:.56; filter:saturate(.5); }
    .sd-badge { position:absolute; top:-9px; right:-6px; background:#22c55e; color:#052e16; border:2px solid #090d1f; border-radius:7px; padding:1px 6px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.58rem; }
    .sd-art { width:72px; height:88px; display:flex; align-items:center; justify-content:center; font-size:2.9rem; }
    .sd-art img { height:100%; width:auto; border-radius:6px; border:2px solid var(--sd-col,#ffe84d); box-shadow:0 4px 10px rgba(0,0,0,.45); }
    .sd-cname { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.78rem; color:#fff; line-height:1.1; }
    .sd-csub { font-size:0.64rem; color:#dbeafe; font-weight:700; line-height:1.15; }
    .sd-buy { appearance:none; width:100%; height:36px; border-radius:10px; border:2.5px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:4px; box-shadow:0 3px 0 #7c3b04; }
    .sd-buy.free { background:linear-gradient(180deg,#63f56e,#16a335); color:#fff; text-shadow:0 1px 0 #052e16; box-shadow:0 3px 0 #052e16; }
    .sd-buy:disabled { opacity:.52; cursor:default; }
    @media (max-width: 820px) { .sd-body { justify-content:flex-start; } }
    @media (max-height: 430px) { .sd-card { flex:0 0 144px; height:215px; padding:8px 7px; } .sd-art { height:72px; font-size:2.4rem; } }
  `;
  document.head.appendChild(s);
}

export function openDailyShop({ onChanged = null, onClose = null } = {}) {
  ensureShopStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div');
  overlay.className = 'sd-ov';
  document.body.appendChild(overlay);
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render() {
    const pet = loadPetState();
    const offers = getDailyShopOffers(pet);
    overlay.innerHTML = `
      <div class="sd-top">
        <button type="button" class="sd-navbtn" id="sd-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="sd-title">🛍️ SKLEP DNIA</div>
        <div class="sd-currow">
          <div class="sd-pill pp">⚡ ${pet.powerPoints || 0}</div>
          <div class="sd-pill">${brawlIcon('coin', 15)} ${pet.coins || 0}</div>
          <div class="sd-pill em">${brawlIcon('gem', 15)} ${pet.emeralds || 0}</div>
        </div>
      </div>
      <div class="sd-body">
        ${offers.map((o) => {
          const affordable = o.currency === 'free'
            || (o.currency === 'coins' && (pet.coins || 0) >= o.price)
            || (o.currency === 'emeralds' && (pet.emeralds || 0) >= o.price);
          const tp = o.card ? (TYPE_BADGE_MAP[o.card.type] || TYPE_BADGE_MAP.normal) : null;
          const artHtml = o.card
            ? `<img src="${escapeHtml(o.card.img)}" alt="${escapeHtml(o.card.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" /><span style="display:none;color:${tp.col};">${tp.ico}</span>`
            : `<span>${o.ico}</span>`;
          const priceHtml = o.bought
            ? '✓ ODEBRANO'
            : (o.currency === 'free'
              ? 'ZA DARMO!'
              : `${o.currency === 'coins' ? brawlIcon('coin', 14) : brawlIcon('gem', 14)} ${o.price}`);
          return `<div class="sd-card ${o.kind === 'free' ? 'free' : ''} ${o.bought ? 'bought' : ''}" style="--sd-col:${o.accent};">
            ${o.kind === 'free' && !o.bought ? '<span class="sd-badge">ZA DARMO</span>' : ''}
            <div class="sd-cname">${escapeHtml(o.title)}</div>
            <div class="sd-art">${artHtml}</div>
            <div class="sd-csub">${escapeHtml(o.subtitle)}</div>
            <button type="button" class="sd-buy ${o.kind === 'free' ? 'free' : ''}" data-buy="${o.id}" ${o.bought || !affordable ? 'disabled' : ''}>${priceHtml}</button>
          </div>`;
        }).join('')}
      </div>`;

    overlay.querySelector('#sd-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const res = buyDailyShopOffer(b.dataset.buy);
      if (!res.ok) { hapticTap(); return; }
      hapticChest();
      onChanged?.();
      openRewardRevealModal({
        title: res.offer.title,
        icon: res.offer.ico,
        lines: res.lines,
        onClose: () => render()
      });
    }));
  }

  render();
}
