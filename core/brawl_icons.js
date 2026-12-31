/**
 * Królestwo Leny v18.2 — ULTRA-HD Ikony (komplet 18 prawdziwych grafik 2.5D z assets/ui/ + precyzyjne SVG!)
 * Podpięte HD: pack, drop, chaos, coin, gem, power, trophy, wardrobe/shop, card/brawlers,
 * pokecard, trick, lock, ticket/pass, flame, quests, glasses, patch, glasses_normal.
 */

import { loadCleanUiSprite } from './ui_sprites.js';

const INK = '#090d1f';

// Komplet 18 grafik 2.5D w assets/ui/ (auto-wycinane tło #E5E7EB + czyste otwory pucharka i kłódki!)
const HD_SPRITE_MAP = Object.freeze({
  pack:           'packBooster',
  drop:           'starrDrop',
  chaos:          'chaosDrop',
  coin:           'icoCoin',
  gem:            'icoGem',
  power:          'icoPower',
  trophy:         'icoTrophy',
  wardrobe:       'icoShop',
  card:           'icoBrawlers',
  pokecard:       'icoPokecard',
  trick:          'icoTrick',
  lock:           'icoLock',
  ticket:         'icoPass',
  flame:          'icoFlame',
  quests:         'icoQuests',
  glasses:        'icoGlassesRg',
  patch:          'icoGlassesPatch',
  glasses_normal: 'icoGlassesNormal'
});

const resolvedHdUrls = Object.create(null);
const loadingHdKeys = new Set();

function makeImgStyle(size) {
  const s = size <= 20 ? Math.round(size * 1.16) : size;
  return `display:block;flex-shrink:0;width:${s}px;height:${s}px;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.38));`;
}

function ensureHdSprite(spKey) {
  if (resolvedHdUrls[spKey] || loadingHdKeys.has(spKey)) return;
  loadingHdKeys.add(spKey);
  loadCleanUiSprite(spKey, 256)
    .then((sp) => {
      loadingHdKeys.delete(spKey);
      if (!sp?.url) return;
      resolvedHdUrls[spKey] = sp.url;
      document.querySelectorAll(`svg[data-bi-sp="${spKey}"]`).forEach((svgEl) => {
        const size = Number(svgEl.getAttribute('width')) || 24;
        const sz = size <= 20 ? Math.round(size * 1.16) : size;
        const cls = svgEl.getAttribute('class') || '';
        const img = document.createElement('img');
        img.src = sp.url;
        img.alt = '';
        img.width = sz;
        img.height = sz;
        if (cls) img.className = cls;
        img.setAttribute('aria-hidden', 'true');
        img.draggable = false;
        img.style.cssText = makeImgStyle(size);
        svgEl.replaceWith(img);
      });
    })
    .catch(() => {
      loadingHdKeys.delete(spKey);
    });
}

export function warmBrawlHdIcons() {
  Object.values(HD_SPRITE_MAP).forEach((spKey) => ensureHdSprite(spKey));
}

const ICON_BODY = Object.freeze({
  hanger: `<path d="M12 5.6a2.3 2.3 0 1 1 2.2 2.3c-.5 0-1 .4-1 1l-.1.7" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M12 5.6a2.3 2.3 0 1 1 2.2 2.3c-.5 0-1 .4-1 1l-.1.7" fill="none" stroke="#f1f5f9" stroke-width="1.15" stroke-linecap="round"/><path d="M12 9.6 3.2 17c-.9.7-.4 2.1.8 2.1h16c1.2 0 1.7-1.4.8-2.1L12 9.6z" fill="#38bdf8" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 11.7 6.8 16.5h10.4L12 11.7z" fill="#0284c7" opacity="0.55"/><path d="M11.6 11.4 6.6 15.8" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.88"/>`,
  wardrobe: `<rect x="4.2" y="9.4" width="15.6" height="10.8" rx="1.6" fill="#334155" stroke="${INK}" stroke-width="1.75"/><rect x="6.5" y="12.2" width="11" height="5.8" rx="1" fill="#38bdf8" stroke="${INK}" stroke-width="1.4"/><path d="M2.8 9.6 4.8 4h14.4l2 5.6z" fill="#ef4444" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M8.2 4 7.2 9.6h3.4L11 4zm4.8 0 .4 5.6h3.4L15.8 4z" fill="#ffffff"/><path d="M2.8 9.6c0 1.4 1.1 2.2 2.3 2.2s2.3-.8 2.3-2.2c0 1.4 1.1 2.2 2.3 2.2s2.3-.8 2.3-2.2c0 1.4 1.1 2.2 2.3 2.2s2.3-.8 2.3-2.2c0 1.4 1.1 2.2 2.3 2.2s2.3-.8 2.3-2.2H2.8z" fill="#ffbe1a" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.4 5.6h4.2" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.85"/>`,
  chest: `<rect x="2.8" y="9" width="18.4" height="11.2" rx="2.4" fill="#d97706" stroke="${INK}" stroke-width="1.75"/><rect x="4.6" y="12.4" width="14.8" height="6" rx="1.1" fill="#92400e" opacity="0.45"/><path d="M2.8 10.6c0-3.5 2.1-5.8 5.2-5.8h8c3.1 0 5.2 2.3 5.2 5.8v1.3H2.8v-1.3z" fill="#ffe047" stroke="${INK}" stroke-width="1.75"/><rect x="2.8" y="10.7" width="18.4" height="2.4" fill="${INK}" opacity="0.28"/><rect x="9.6" y="9.8" width="4.8" height="5.8" rx="1.2" fill="#fff05c" stroke="${INK}" stroke-width="1.5"/><circle cx="12" cy="12.6" r="1.05" fill="${INK}"/><path d="M5.6 6.8h5.6" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.9"/>`,
  quests: `<rect x="4.8" y="4.4" width="14.4" height="16.4" rx="2.2" fill="#fb923c" stroke="${INK}" stroke-width="1.75"/><rect x="6.7" y="6.6" width="10.6" height="12" rx="1.1" fill="#ffffff" stroke="${INK}" stroke-width="1.3"/><rect x="8.8" y="2.4" width="6.4" height="3.2" rx="1.1" fill="#cbd5e1" stroke="${INK}" stroke-width="1.5"/><path d="m8.6 13.1 2.4 2.4 4.6-4.9" fill="none" stroke="#0ea5e9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  potion: `<rect x="8.8" y="2.6" width="6.4" height="3.2" rx="1.1" fill="#d97706" stroke="${INK}" stroke-width="1.65"/><path d="M9.8 5.8v3.2L4.2 17.5a3.1 3.1 0 0 0 2.6 4.6h10.4a3.1 3.1 0 0 0 2.6-4.6L14.2 9V5.8z" fill="#7dd3fc" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M6.2 15.2h11.6l1.2 2a1.7 1.7 0 0 1-1.5 2.6H6.5A1.7 1.7 0 0 1 5 17.2l1.2-2z" fill="#ec4899"/><circle cx="9.6" cy="17.2" r="1.2" fill="#ffe84d"/><circle cx="14.4" cy="18.1" r="1" fill="#ffffff"/><path d="M7.8 12.6 9.5 9.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>`,
  camera: `<path d="M7.4 6.6 9 3.8h6l1.6 2.8H19.6A2.2 2.2 0 0 1 21.8 8.8v9.4a2.2 2.2 0 0 1-2.2 2.2H4.4a2.2 2.2 0 0 1-2.2-2.2V8.8a2.2 2.2 0 0 1 2.2-2.2h3z" fill="#38bdf8" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M3 16.4h18v2.6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2.6z" fill="#0284c7" opacity="0.72"/><circle cx="12" cy="13.4" r="4.5" fill="#1e293b" stroke="${INK}" stroke-width="1.65"/><circle cx="12" cy="13.4" r="2.7" fill="#7dd3fc"/><circle cx="10.8" cy="12.2" r="1" fill="#ffffff"/><circle cx="18.2" cy="9.4" r="1.2" fill="#ffe047" stroke="${INK}" stroke-width="1"/>`,
  gym: `<rect x="2.2" y="7.4" width="4" height="9.2" rx="1.4" fill="#4ade80" stroke="${INK}" stroke-width="1.65"/><rect x="17.8" y="7.4" width="4" height="9.2" rx="1.4" fill="#4ade80" stroke="${INK}" stroke-width="1.65"/><rect x="5.6" y="5" width="3.6" height="14" rx="1.4" fill="#16a34a" stroke="${INK}" stroke-width="1.65"/><rect x="14.8" y="5" width="3.6" height="14" rx="1.4" fill="#16a34a" stroke="${INK}" stroke-width="1.65"/><rect x="9.2" y="10.2" width="5.6" height="3.6" rx="0.9" fill="#e2e8f0" stroke="${INK}" stroke-width="1.5"/>`,
  drop: `<path d="M12 1.9 15.1 8.1l6.8 1-4.9 4.7 1.2 6.8L12 17.3l-6.2 3.3L7 13.8 2.1 9.1l6.8-1L12 1.9z" fill="#ffe047" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 4.4 13.8 8.2l3.8.6" fill="none" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.9"/><circle cx="9.8" cy="11.6" r="1.15" fill="${INK}"/><circle cx="14.2" cy="11.6" r="1.15" fill="${INK}"/><path d="M10.2 14.1c1 1.1 2.6 1.1 3.6 0" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,
  chaos: `<path d="M12 1.6 15.4 6.2 21.2 6.8 18.6 12l2.6 5.2-5.8.6L12 22.4 8.6 17.8l-5.8-.6L5.4 12 2.8 6.8l5.8-.6L12 1.6z" fill="#10b981" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 4.5 14.4 8.1 18 8.6 16.2 12l1.8 3.4-3.6.5L12 19.5 9.6 15.9 6 15.4 7.8 12 6 8.6l3.6-.5L12 4.5z" fill="#34d399"/><path d="M8.8 10.6 11.1 12 8.8 13.2zM15.2 10.6 12.9 12l2.3 1.2z" fill="#052e16"/><circle cx="10.2" cy="11.6" r="0.65" fill="#fef08a"/><circle cx="13.8" cy="11.6" r="0.65" fill="#fef08a"/>`,
  power: `<path d="M13.8 2 4.6 13.2h6.2L9.4 22l9.8-11.6h-6.2L13.8 2z" fill="#f472b6" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M13.4 4.2 7.5 12h4.2l-.7 6.2 5.9-7.1h-4.2l.7-6.9z" fill="#f9a8d4" opacity="0.65"/><path d="M11.6 6.2 7.8 11" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.9"/>`,
  flame: `<path d="M12.6 2c.6 3.1-1.3 5.2-1.8 7-.5-1.1-.8-2.3-.7-3.4C7 7.6 5 10.7 5 14a7 7 0 0 0 14 0c0-4.4-2.8-8.9-6.4-12z" fill="#f97316" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M12.2 10c1.6 1.7 2.8 3.6 2.8 5.4a3 3 0 0 1-6 0c0-1.6 1.2-3.4 3.2-5.4z" fill="#ffe84d"/>`,
  pokecard: `<rect x="3.2" y="4.8" width="12.2" height="16.2" rx="2" transform="rotate(-11 9.3 12.9)" fill="#38bdf8" stroke="${INK}" stroke-width="1.6"/><rect x="7.8" y="3.2" width="12.6" height="16.8" rx="2.1" transform="rotate(6 14.1 11.6)" fill="#ffffff" stroke="${INK}" stroke-width="1.75"/><path d="M8.6 9.8a5.4 5.4 0 0 1 10.8 0z" transform="rotate(6 14.1 11.6)" fill="#ef4444"/><line x1="8.3" y1="10.4" x2="19.9" y2="10.4" transform="rotate(6 14.1 11.6)" stroke="${INK}" stroke-width="1.6"/><circle cx="14.1" cy="10.4" r="2.2" transform="rotate(6 14.1 11.6)" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/><path d="M10.2 15.6h7.6" transform="rotate(6 14.1 11.6)" stroke="#fbbf24" stroke-width="1.9" stroke-linecap="round"/>`,
  pack: `<path d="M6.2 2.4h11.6l-1.1 2.8H7.3L6.2 2.4zM6.2 21.6h11.6l-1.1-2.8H7.3l-1.1 2.8z" fill="#f59e0b" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><rect x="6" y="4.8" width="12" height="14.4" rx="1.6" fill="#8b5cf6" stroke="${INK}" stroke-width="1.75"/><circle cx="12" cy="12" r="3.6" fill="#ffe84d" stroke="${INK}" stroke-width="1.4"/><path d="M8.4 7.4h7.2" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.75"/>`,
  star: `<path d="M12 2.2 15 8.3l6.7 1-4.8 4.7 1.1 6.7L12 17.5 6 20.7l1.1-6.7-4.8-4.7 6.7-1L12 2.2z" fill="#ffd836" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 4.6 13.7 8.1l3.6.5" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.88"/>`,
  crown: `<path d="M3 18 2.2 7.4 8 11.4 12 4l4 7.4 5.8-4L21 18H3z" fill="#ffe047" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><rect x="3" y="17.5" width="18" height="3.1" rx="1.1" fill="#f59e0b" stroke="${INK}" stroke-width="1.6"/><circle cx="12" cy="13.8" r="1.7" fill="#ff3b78" stroke="${INK}" stroke-width="1.1"/><circle cx="7.4" cy="14.6" r="1.15" fill="#38bdf8" stroke="${INK}" stroke-width="1"/><circle cx="16.6" cy="14.6" r="1.15" fill="#38bdf8" stroke="${INK}" stroke-width="1"/>`,
  gem: `<path d="M7.4 3.2h9.2l4.8 6.1L12 21 2.6 9.3 7.4 3.2z" fill="#10b981" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M7.4 3.2h9.2l-2.3 6.1H9.7L7.4 3.2z" fill="#6ee7b7"/><path d="M2.6 9.3h7.1L12 21 2.6 9.3z" fill="#34d399"/><path d="M14.3 9.3h7.1L12 21l2.3-11.7z" fill="#059669"/><path d="M9.7 5.2h4.6" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.9"/>`,
  coin: `<circle cx="12" cy="12.5" r="9.1" fill="#d97706" stroke="${INK}" stroke-width="1.75"/><circle cx="12" cy="11.4" r="8.6" fill="#ffe84d" stroke="${INK}" stroke-width="1.75"/><circle cx="12" cy="11.4" r="5.9" fill="#fbbf24" stroke="#d97706" stroke-width="1.15"/><path d="M12 7.4 13.2 9.9l2.7.4-1.9 1.9.4 2.7-2.4-1.3-2.4 1.3.4-2.7-1.9-1.9 2.7-.4L12 7.4z" fill="#fff7c2" stroke="#b45309" stroke-width="0.9" stroke-linejoin="round"/><path d="M7.6 6.3a6.1 6.1 0 0 1 5.8-1.5" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.88"/>`,
  trophy: `<path d="M6.4 3.8h11.2v6.2a5.6 5.6 0 0 1-11.2 0V3.8z" fill="#ffe047" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M6.4 5.8H3.4a2.5 2.5 0 0 0 2.6 4.4M17.6 5.8h3a2.5 2.5 0 0 1-2.6 4.4" fill="none" stroke="${INK}" stroke-width="1.65" stroke-linecap="round"/><rect x="10.2" y="15.2" width="3.6" height="3" fill="#f59e0b" stroke="${INK}" stroke-width="1.5"/><rect x="7.2" y="18" width="9.6" height="3" rx="1.1" fill="#d97706" stroke="${INK}" stroke-width="1.6"/><path d="M9 6.2v3.8" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>`,
  glasses: `<rect x="2" y="8" width="8.3" height="7.4" rx="2.2" fill="#22c55e" stroke="${INK}" stroke-width="1.7"/><rect x="13.7" y="8" width="8.3" height="7.4" rx="2.2" fill="#ef4444" stroke="${INK}" stroke-width="1.7"/><path d="M10.3 11.4h3.4" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/><path d="M3.7 9.9h2.8M15.4 9.9h2.8" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.88"/>`,
  patch: `<rect x="2" y="8" width="8.3" height="7.4" rx="2.2" fill="#38bdf8" stroke="${INK}" stroke-width="1.7"/><rect x="13.7" y="8" width="8.3" height="7.4" rx="2.2" fill="#f1f5f9" stroke="${INK}" stroke-width="1.7"/><path d="M10.3 11.4h3.4" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/><path d="m15.1 9.9 5.4 3.6M20.5 9.9l-5.4 3.6" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round"/><path d="M3.7 9.9h2.8" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.88"/>`,
  glasses_normal: `<rect x="2" y="8" width="8.3" height="7.4" rx="2.2" fill="#bae6fd" stroke="${INK}" stroke-width="1.7"/><rect x="13.7" y="8" width="8.3" height="7.4" rx="2.2" fill="#bae6fd" stroke="${INK}" stroke-width="1.7"/><path d="M10.3 11.4h3.4" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/><path d="M3.9 9.9 6.6 13.3M15.6 9.9l2.7 3.4" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>`,
  lock: `<path d="M7.6 10.6V7.9a4.4 4.4 0 0 1 8.8 0v2.7" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M7.6 10.6V7.9a4.4 4.4 0 0 1 8.8 0v2.7" fill="none" stroke="#e2e8f0" stroke-width="1.15"/><rect x="4.6" y="10.2" width="14.8" height="10.6" rx="2.4" fill="#fbbf24" stroke="${INK}" stroke-width="1.75"/><rect x="6.4" y="11.5" width="11.2" height="1.8" rx="0.9" fill="#fff7c2" opacity="0.72"/><circle cx="12" cy="15" r="1.5" fill="${INK}"/><rect x="11.3" y="15.5" width="1.4" height="3" rx="0.5" fill="${INK}"/>`,
  back: `<path d="M15.4 4.4 6.6 12l8.8 7.6v-4L11.4 12l4-3.6V4.4z" fill="#ffffff" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/>`,
  home: `<path d="M12 3.2 3 10.8h2.4v9.2h5v-5.2h3.2V20h5v-9.2H21L12 3.2z" fill="#ffe047" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 3.2 3 10.8h18L12 3.2z" fill="#ef4444" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>`,
  heart: `<path d="M12 20.4 4.2 13a5 5 0 0 1 0-7.2 4.8 4.8 0 0 1 7 .2L12 6.8l.8-.8a4.8 4.8 0 0 1 7-.2 5 5 0 0 1 0 7.2L12 20.4z" fill="#ff4d94" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M7.2 7.2a2.2 2.2 0 0 0-1.4 2.3" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.88"/>`,
  bolt: `<path d="M13.8 2 4.6 13.2h6.2L9.4 22l9.8-11.6h-6.2L13.8 2z" fill="#ffe84d" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M11.8 6.2 8 11.2" stroke="#ffffff" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>`,
  apple: `<path d="M12 6.8c2.2-2 5.8-1.4 7 1.4 1.6 3.7-.3 10.1-3.8 11.7-1.2.6-2.1.2-3.2-.2-1.1.4-2 .8-3.2.2C5.3 18.3 3.4 11.9 5 8.2c1.2-2.8 4.8-3.4 7-1.4z" fill="#4ade80" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 6.8V3.5" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="15.4" cy="4.2" rx="2.4" ry="1.3" transform="rotate(-24 15.4 4.2)" fill="#22c55e" stroke="${INK}" stroke-width="1.2"/>`,
  bubble: `<circle cx="11.4" cy="12.6" r="8" fill="#7dd3fc" stroke="${INK}" stroke-width="1.7"/><path d="M7.6 9.3a5 5 0 0 1 4.9-1.9" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round"/><circle cx="18.5" cy="5.6" r="2.4" fill="#e0f2fe" stroke="${INK}" stroke-width="1.4"/>`,
  moon: `<path d="M17.6 14.4A7.4 7.4 0 0 1 9.6 6.4a7.3 7.3 0 0 1 .4-2.3 8.2 8.2 0 1 0 9.9 9.9 7.3 7.3 0 0 1-2.3.4z" fill="#ffe84d" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><circle cx="17.6" cy="6.2" r="1.4" fill="#fff8c4"/>`,
  sun: `<circle cx="12" cy="12" r="4.8" fill="#ffe047" stroke="${INK}" stroke-width="1.75"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4 17.1 6.9M6.9 17.1l-1.5 1.5" stroke="#ffbe1a" stroke-width="2.2" stroke-linecap="round"/>`,
  water: `<path d="M12 2.5S4.8 10.6 4.8 14.8a7.2 7.2 0 0 0 14.4 0C19.2 10.6 12 2.5 12 2.5z" fill="#38bdf8" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M8.6 13.7a3.4 3.4 0 0 0 2.5 4.2" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.88"/>`,
  card: `<rect x="2.5" y="5.6" width="10.8" height="14.4" rx="2" transform="rotate(-10 7.9 12.8)" fill="#ef4444" stroke="${INK}" stroke-width="1.65"/><rect x="10.7" y="5.6" width="10.8" height="14.4" rx="2" transform="rotate(10 16.1 12.8)" fill="#38bdf8" stroke="${INK}" stroke-width="1.65"/><rect x="6.3" y="3.4" width="11.4" height="16" rx="2.2" fill="#ffe84d" stroke="${INK}" stroke-width="1.75"/><path d="M12 7.4 13.3 10l2.9.4-2.1 2 .5 2.9L12 13.9l-2.6 1.4.5-2.9-2.1-2 2.9-.4L12 7.4z" fill="#a855f7" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`,
  shield: `<path d="M12 2.4 20.2 5.4v6.6c0 5-3.4 8.4-8.2 9.9C7.2 20.4 3.8 17 3.8 12V5.4L12 2.4z" fill="#38bdf8" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M12 7.6 13.6 10.9l3.5.5-2.5 2.4.6 3.5L12 15.6l-3.2 1.7.6-3.5-2.5-2.4 3.5-.5L12 7.6z" fill="#ffe047" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`,
  play: `<path d="M6.4 3.8 20 12 6.4 20.2V3.8z" fill="#ffffff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`,
  ticket: `<path d="M2.6 6.4h18.8v3.9a2 2 0 0 0 0 3.4v3.9H2.6v-3.9a2 2 0 0 0 0-3.4V6.4z" fill="#ffe84d" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/><path d="M2.6 13.6h18.8v4H2.6v-4z" fill="#f59e0b" opacity="0.52"/><path d="M9.4 6.6v10.8" stroke="${INK}" stroke-width="1.5" stroke-dasharray="2.2 1.8"/><path d="M15.4 9.2 16.5 11.4l2.4.3-1.7 1.7.4 2.3-2.2-1.1-2.2 1.1.4-2.3-1.7-1.7 2.4-.3 1.1-2.2z" fill="#38bdf8" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`,
  friends: `<circle cx="7.2" cy="9.6" r="4" fill="#38bdf8" stroke="${INK}" stroke-width="1.6"/><circle cx="16.8" cy="9.6" r="4" fill="#ff7ac6" stroke="${INK}" stroke-width="1.6"/><circle cx="12" cy="14.4" r="4.4" fill="#ffe84d" stroke="${INK}" stroke-width="1.65"/><circle cx="10.6" cy="13.9" r="0.7" fill="${INK}"/><circle cx="13.4" cy="13.9" r="0.7" fill="${INK}"/><path d="M10.5 15.8c.9.8 2.1.8 3 0" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`,
  trick: `<path d="M12 2.4 14.2 8.1 19.8 10.3 14.2 12.5 12 18.2 9.8 12.5 4.2 10.3 9.8 8.1 12 2.4z" fill="#ffe84d" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/><path d="M18.6 15.1 19.6 17.3 21.8 18.3 19.6 19.3 18.6 21.5 17.6 19.3 15.4 18.3 17.6 17.3 18.6 15.1z" fill="#ff7ac6" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><circle cx="6.2" cy="18.1" r="1.9" fill="#5ce1ff" stroke="${INK}" stroke-width="1.15"/>`,
  gear: `<circle cx="12" cy="12" r="7.4" fill="none" stroke="#e2e8f0" stroke-width="3.2" stroke-dasharray="3.2 2.4"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="${INK}" stroke-width="1.2"/><circle cx="12" cy="12" r="3.4" fill="#38bdf8" stroke="${INK}" stroke-width="1.6"/>`
});

const ALIASES = Object.freeze({
  shop:     'wardrobe',
  brawlers: 'card',
  pass:     'ticket'
});

export function hasBrawlIcon(name) {
  const key = ALIASES[name] || name;
  return Boolean(ICON_BODY[key]);
}

export function brawlIcon(name, size = 24, className = '') {
  const key = ALIASES[name] || name;
  const s = Math.max(12, Math.round(Number(size) || 24));
  const cls = className ? ` class="${className}"` : '';
  const spKey = HD_SPRITE_MAP[key];

  if (spKey) {
    if (resolvedHdUrls[spKey]) {
      const sz = s <= 20 ? Math.round(s * 1.16) : s;
      return `<img${cls} src="${resolvedHdUrls[spKey]}" alt="" width="${sz}" height="${sz}" draggable="false" aria-hidden="true" style="${makeImgStyle(s)}" />`;
    }
    ensureHdSprite(spKey);
  }

  const body = ICON_BODY[key] || ICON_BODY.star;
  const spAttr = spKey ? ` data-bi-sp="${spKey}"` : '';
  return `<svg${cls}${spAttr} width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" style="display:block;flex-shrink:0;overflow:visible;">${body}</svg>`;
}

export function getBrawlIconList() {
  return Object.keys(ICON_BODY);
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => { warmBrawlHdIcons(); }, 180);
}