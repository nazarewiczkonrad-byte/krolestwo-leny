/**
 * Królestwo Leny v18.2 — SKLEP DNIA (animowane tło + Booster Pikachu HD + przesypywanie walut!)
 * - Przy Monetach / Punktach Mocy: ZERO popupu! Od razu lecą do liczników u góry, a kafelek się wygasza!
 * - Przy Paczce Kart: otwiera się OD RAZU!
 */

import { loadPetState, savePetState, addPokemonPack } from './petstate.js';
import {
  POKEMON_CARDS_CATALOG, TYPE_BADGE_MAP, getPokemonRarityMeta, grantRolledPokemonCard
} from './pokemon_cards.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest } from './haptics.js';
import { openRewardRevealModal } from './drops.js';
import { flyCurrencyBurst, animateCountUp } from './ui_juice.js';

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
  const ownedMap = pet?.pokemonCards?.owned || {};
  const seed = hashDateKey(dateKey);

  const freeIsPp = (seed % 2) === 1;
  const freeOffer = {
    id: 'free_gift',
    kind: 'free',
    title: 'DARMOWY PREZENT',
    subtitle: freeIsPp ? '+10 Punktów Mocy' : '+15 Monet',
    svg: freeIsPp ? 'power' : 'coin',
    ico: freeIsPp ? '⚡' : '🪙',
    currency: 'free',
    price: 0,
    reward: freeIsPp ? { pp: 10 } : { coins: 15 },
    bought: bought.has('free_gift'),
    accent: '#4ade80'
  };

  const unownedPool = POKEMON_CARDS_CATALOG.filter(
    (c) => (c.rarity === 'common' || c.rarity === 'holo') && !(ownedMap[c.id] > 0)
  );
  const dailyCard = unownedPool.length ? unownedPool[seed % unownedPool.length] : null;
  const cardOffer = dailyCard
    ? {
        id: 'daily_card',
        kind: 'card',
        title: dailyCard.name.toUpperCase(),
        subtitle: `${getPokemonRarityMeta(dailyCard.rarity).label} • NOWA!`,
        card: dailyCard,
        svg: 'pokecard',
        ico: '⭐',
        currency: 'coins',
        price: dailyCard.rarity === 'holo' ? 220 : 110,
        reward: { cardId: dailyCard.id },
        bought: bought.has('daily_card'),
        accent: getPokemonRarityMeta(dailyCard.rarity).col
      }
    : {
        id: 'daily_card',
        kind: 'pp',
        title: 'PUNKTY MOCY ×45',
        subtitle: 'Bonus (masz wszystkie!)',
        svg: 'power',
        ico: '⚡',
        currency: 'coins',
        price: 100,
        reward: { pp: 45 },
        bought: bought.has('daily_card'),
        accent: '#f472b6'
      };

  return [
    freeOffer,
    {
      id: 'pp_for_coins',
      kind: 'pp',
      title: 'PUNKTY MOCY ×30',
      subtitle: 'Do ulepszeń Mocy 1–11',
      svg: 'power',
      ico: '⚡',
      currency: 'coins',
      price: 70,
      reward: { pp: 30 },
      bought: bought.has('pp_for_coins'),
      accent: '#f472b6'
    },
    cardOffer,
    {
      id: 'pack_for_gems',
      kind: 'pack',
      title: 'PACZKA KART (×2)',
      subtitle: '2 NOWE karty bez powtórek!',
      svg: 'pack',
      ico: '⭐',
      currency: 'emeralds',
      price: 120,
      reward: { pack: 1 },
      bought: bought.has('pack_for_gems'),
      accent: '#ffe84d'
    },
    {
      id: 'coins_for_gems',
      kind: 'coins',
      title: 'MONETY ×150',
      subtitle: 'Na sztuczki i ulepszenia',
      svg: 'coin',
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
  return !(pet?.shopDaily?.bought || []).includes('free_gift');
}

export function buyDailyShopOffer(offerId) {
  const pet = loadPetState();
  const offer = getDailyShopOffers(pet).find((o) => o.id === offerId);
  if (!offer) return { ok: false, reason: 'not_found' };
  if (offer.bought) return { ok: false, reason: 'already_bought' };
  if (offer.currency === 'coins' && (pet.coins || 0) < offer.price) return { ok: false, reason: 'no_coins' };
  if (offer.currency === 'emeralds' && (pet.emeralds || 0) < offer.price) return { ok: false, reason: 'no_emeralds' };

  const prev = { coins: pet.coins || 0, pp: pet.powerPoints || 0, emeralds: pet.emeralds || 0 };
  if (offer.currency === 'coins') pet.coins -= offer.price;
  if (offer.currency === 'emeralds') pet.emeralds -= offer.price;
  if (!pet.shopDaily.bought.includes(offer.id)) pet.shopDaily.bought.push(offer.id);

  const lines = [];
  if (offer.reward.coins) { pet.coins = (pet.coins || 0) + offer.reward.coins; lines.push(`🪙 +${offer.reward.coins} Monet`); }
  if (offer.reward.pp) { pet.powerPoints = (pet.powerPoints || 0) + offer.reward.pp; lines.push(`⚡ +${offer.reward.pp} Punktów Mocy`); }
  savePetState(pet, true);

  let openPackNow = false;
  if (offer.reward.pack) {
    addPokemonPack(offer.reward.pack);
    openPackNow = true;
    lines.push('PACZKA KART POKÉMON (2 NOWE!)');
  }
  if (offer.reward.cardId && offer.card) {
    const pulled = grantRolledPokemonCard(offer.card);
    if (pulled) lines.push(`Nowa karta w Klaserze: ${pulled.card.name}!`);
  }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { ok: true, offer, lines, openPackNow, prev, pet: loadPetState() };
}

function buildSparklesHtml() {
  return Array.from({ length: 18 }, (_, i) => {
    const left = (i * 5.7 + (i % 3) * 2.1) % 98;
    const dur = 7 + (i % 5) * 1.9;
    const delay = -((i * 1.1) % 8);
    const size = 9 + (i % 3) * 5;
    return `<span class="sd-spk" style="left:${left.toFixed(1)}%;font-size:${size}px;animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s;">${i % 2 === 0 ? '✦' : '·'}</span>`;
  }).join('');
}

function ensureShopStyles() {
  const old = document.getElementById('kl-sd-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-sd-styles';
  s.textContent = `
    .sd-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 20%, #b45309 0%, #451a03 55%, #1c0b04 100%); overflow:hidden; }
    .sd-bg-fx { position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:0; }
    .sd-spk { position:absolute; bottom:-24px; color:rgba(254,240,138,.45); text-shadow:0 0 8px rgba(251,191,36,.7); animation:sdRise linear infinite; }
    @keyframes sdRise { 0%{transform:translateY(0) scale(.6);opacity:0} 18%{opacity:.85} 85%{opacity:.55} 100%{transform:translateY(-112vh) scale(1.1);opacity:0} }
    .sd-top { position:relative; z-index:3; flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:rgba(12,17,46,.92); border-bottom:2.5px solid #090d1f; }
    .sd-navbtn { appearance:none; width:40px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .sd-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.06rem; text-transform:uppercase; color:#ffe84d; display:inline-flex; align-items:center; gap:7px; }
    .sd-currow { display:flex; align-items:center; gap:5px; }
    .sd-pill { display:inline-flex; align-items:center; gap:4px; height:30px; padding:0 9px; border-radius:8px; border:2px solid #090d1f; background:#101736; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; color:#ffe866; }
    .sd-pill.pp { color:#f5a3d4; } .sd-pill.em { color:#6ee7b7; }
    .sd-body { position:relative; z-index:2; flex:1 1 0%; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; display:flex; align-items:center; justify-content:center; gap:12px; padding:12px max(14px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left)); touch-action:pan-x; }
    .sd-card { flex:0 0 158px; height:min(74vh, 254px); background:linear-gradient(180deg,#1e3a8a,#101d4a); border:2.5px solid var(--sd-col,#ffe84d); border-radius:15px; padding:10px 9px; box-shadow:0 5px 0 #090d1f; display:flex; flex-direction:column; align-items:center; justify-content:space-between; text-align:center; gap:6px; position:relative; transition:opacity .28s ease, filter .28s ease; }
    .sd-card.free { background:linear-gradient(180deg,#15803d,#052e16); }
    .sd-card.pack { background:linear-gradient(180deg,#6d28d9,#2e1065); box-shadow:0 0 18px rgba(255,232,77,.35), 0 5px 0 #090d1f; }
    .sd-card.bought { opacity:.56; filter:saturate(.5); }
    .sd-badge { position:absolute; top:-8px; right:-6px; background:#5ef27c; color:#052e16; border:2px solid #090d1f; border-radius:6px; padding:1px 6px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.56rem; }
    .sd-art { position:relative; width:84px; height:96px; display:flex; align-items:center; justify-content:center; }
    .sd-art img.sd-card-img { height:100%; width:auto; border-radius:7px; border:2px solid var(--sd-col,#ffe84d); box-shadow:0 4px 12px rgba(0,0,0,.45); }
    .sd-holo-wrap { position:relative; height:100%; border-radius:7px; overflow:hidden; display:inline-flex; }
    .sd-holo-wrap.is-holo::after { content:''; position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen; background:linear-gradient(120deg,transparent 15%,rgba(255,255,255,.55) 45%,rgba(92,225,255,.4) 55%,transparent 80%); background-size:240% 240%; animation:sdSheen 2.4s linear infinite; }
    @keyframes sdSheen { 0%{background-position:200% 0} 100%{background-position:-200% 100%} }
    .sd-cname { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.78rem; color:#fff; line-height:1.1; }
    .sd-csub { font-size:0.64rem; color:#dbeafe; font-weight:700; line-height:1.15; }
    .sd-buy { appearance:none; width:100%; height:36px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:4px; box-shadow:0 3px 0 #7c3b04; }
    .sd-buy.free { background:linear-gradient(180deg,#5ef27c,#16a335); color:#fff; text-shadow:0 1px 0 #052e16; box-shadow:0 3px 0 #052e16; }
    .sd-buy:disabled { opacity:.52; cursor:default; }
    @media (max-width: 820px) { .sd-body { justify-content:flex-start; } }
    @media (max-height: 430px) { .sd-card { flex:0 0 144px; height:216px; padding:8px 7px; } .sd-art { height:78px; } }
    @media (prefers-reduced-motion: reduce) { .sd-spk, .sd-holo-wrap.is-holo::after { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

export function openDailyShop({ onChanged = null, onClose = null } = {}) {
  ensureShopStyles();
  pauseAllThreeViewports();

  const overlay = document.createElement('div'); overlay.className = 'sd-ov';
  document.body.appendChild(overlay);
  let busy = false;
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function render() {
    const pet = loadPetState();
    const offers = getDailyShopOffers(pet);
    overlay.innerHTML = `
      <div class="sd-bg-fx">${buildSparklesHtml()}</div>
      <div class="sd-top">
        <button type="button" class="sd-navbtn" id="sd-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="sd-title">${brawlIcon('shop', 22)} SKLEP DNIA</div>
        <div class="sd-currow">
          <div class="sd-pill pp" id="sd-pill-pp">${brawlIcon('power', 15)} <span id="sd-val-pp">${pet.powerPoints || 0}</span></div>
          <div class="sd-pill" id="sd-pill-coin">${brawlIcon('coin', 15)} <span id="sd-val-coin">${pet.coins || 0}</span></div>
          <div class="sd-pill em" id="sd-pill-gem">${brawlIcon('gem', 15)} <span id="sd-val-gem">${pet.emeralds || 0}</span></div>
        </div>
      </div>
      <div class="sd-body">
        ${offers.map((o) => {
          const affordable = o.currency === 'free'
            || (o.currency === 'coins' && (pet.coins || 0) >= o.price)
            || (o.currency === 'emeralds' && (pet.emeralds || 0) >= o.price);
          const tp = o.card ? (TYPE_BADGE_MAP[o.card.type] || TYPE_BADGE_MAP.normal) : null;
          const artHtml = o.card
            ? `<div class="sd-holo-wrap ${o.card.rarity === 'holo' ? 'is-holo' : ''}"><img class="sd-card-img" src="${escapeHtml(o.card.img)}" alt="${escapeHtml(o.card.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" /><span style="display:none;color:${tp.col};font-size:2.4rem;">${tp.ico}</span></div>`
            : brawlIcon(o.svg || 'star', o.kind === 'pack' ? 76 : 54);
          const priceHtml = o.bought
            ? '✓ ODEBRANO'
            : (o.currency === 'free'
              ? 'ZA DARMO!'
              : `${o.currency === 'coins' ? brawlIcon('coin', 14) : brawlIcon('gem', 14)} ${o.price}`);
          return `<div class="sd-card ${o.kind === 'free' ? 'free' : ''} ${o.kind === 'pack' ? 'pack' : ''} ${o.bought ? 'bought' : ''}" style="--sd-col:${o.accent};">
            ${o.kind === 'free' && !o.bought ? '<span class="sd-badge">DARMO</span>' : ''}
            <div class="sd-cname">${escapeHtml(o.title)}</div>
            <div class="sd-art">${artHtml}</div>
            <div class="sd-csub">${escapeHtml(o.subtitle)}</div>
            <button type="button" class="sd-buy ${o.kind === 'free' ? 'free' : ''}" data-buy="${o.id}" ${o.bought || !affordable ? 'disabled' : ''}>${priceHtml}</button>
          </div>`;
        }).join('')}
      </div>`;

    overlay.querySelector('#sd-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      if (busy) return;
      const res = buyDailyShopOffer(b.dataset.buy);
      if (!res.ok) { hapticTap(); return; }
      busy = true;
      hapticChest();
      onChanged?.();

      if (res.openPackNow) {
        const opened = openPokemonPackModal({
          consumeInventory: true,
          onDone: () => { busy = false; onChanged?.(); render(); }
        });
        if (opened) return;
      }

      // Waluty: ZERO popupu! Przesypują się prosto do górnych liczników!
      if (res.offer.reward.coins || res.offer.reward.pp) {
        const cardEl = b.closest('.sd-card');
        cardEl?.classList.add('bought');
        cardEl?.querySelector('.sd-badge')?.remove();
        b.disabled = true; b.textContent = '✓ ODEBRANO';

        // Odśwież ewentualny koszt zakupu (np. -70 Monet / -20 Emeraldów)
        const coinNum = overlay.querySelector('#sd-val-coin');
        const gemNum = overlay.querySelector('#sd-val-gem');
        const ppNum = overlay.querySelector('#sd-val-pp');
        if (res.offer.currency === 'coins' && coinNum) coinNum.textContent = String(res.pet.coins);
        if (res.offer.currency === 'emeralds' && gemNum) gemNum.textContent = String(res.pet.emeralds);

        const isCoins = Boolean(res.offer.reward.coins);
        const kind = isCoins ? 'coin' : 'power';
        const toEl = overlay.querySelector(isCoins ? '#sd-pill-coin' : '#sd-pill-pp');
        const numEl = isCoins ? coinNum : ppNum;
        const prevVal = isCoins ? res.prev.coins : res.prev.pp;
        const nextVal = isCoins ? res.pet.coins : res.pet.powerPoints;

        flyCurrencyBurst({
          fromEl: cardEl || b, toEl, kind, count: 9,
          onArrived: () => animateCountUp(numEl, prevVal, nextVal),
          onDone: () => { busy = false; render(); }
        });
        return;
      }

      openRewardRevealModal({
        title: res.offer.title,
        icon: res.offer.ico,
        lines: res.lines,
        onClose: () => { busy = false; render(); }
      });
    }));
  }

  render();
}