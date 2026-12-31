/**
 * Królestwo Leny v18.2 — Silnik Soczystości UI (Latające Ikony 2.5D HD, Count-Up, Kaskada & Banery)
 * Przesypywanie monet / emeraldów / punktów mocy prosto do górnych liczników bez nudnych popupów!
 */

import { loadCleanUiSprite } from './ui_sprites.js';

const EMOJI_TO_SPRITE = Object.freeze({
  '🪙': 'icoCoin',
  '💎': 'icoGem',
  '⚡': 'icoPower',
  '🏆': 'icoTrophy',
  '🌟': 'starrDrop',
  '☄️': 'chaosDrop',
  '📦': 'packBooster',
  coin:   'icoCoin',
  gem:    'icoGem',
  power:  'icoPower',
  trophy: 'icoTrophy',
  drop:   'starrDrop',
  chaos:  'chaosDrop',
  pack:   'packBooster'
});

function ensureJuiceStyles() {
  if (document.getElementById('kl-juice-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-juice-styles';
  s.textContent = `
    .kl-fly-tok { position:fixed; z-index:10095; pointer-events:none; font-size:1.35rem; filter:drop-shadow(0 3px 6px rgba(0,0,0,.48)); will-change:transform,opacity; }
    .kl-fly-tok img { width:26px; height:26px; object-fit:contain; display:block; }
    @keyframes klJuicePop { 0% { transform:scale(1); } 45% { transform:scale(1.24); } 100% { transform:scale(1); } }
    .kl-juice-pop { animation:klJuicePop .32s cubic-bezier(.2,1.4,.4,1); }
    @keyframes klStaggerIn { 0% { opacity:0; transform:translateY(12px) scale(.96); } 100% { opacity:1; transform:translateY(0) scale(1); } }
    .kl-stagger-in { animation:klStaggerIn .28s cubic-bezier(.2,1.15,.35,1) both; }
    .kl-float-banner { position:fixed; top:max(14px, env(safe-area-inset-top)); left:50%; transform:translateX(-50%) translateY(-16px) scale(.9); z-index:10080; pointer-events:none; background:linear-gradient(180deg,#2c3f8a,#16204a); border:2.5px solid #ffe047; border-radius:16px; padding:8px 16px; color:#fff; font-weight:900; font-size:0.88rem; display:inline-flex; align-items:center; gap:8px; box-shadow:0 6px 0 #0e1224, 0 14px 30px rgba(0,0,0,.55); opacity:0; transition:transform .28s cubic-bezier(.2,1.35,.4,1), opacity .26s ease; max-width:92vw; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .kl-float-banner.show { opacity:1; transform:translateX(-50%) translateY(0) scale(1); }
    @media (prefers-reduced-motion: reduce) { .kl-stagger-in, .kl-juice-pop { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

export function popElement(el) {
  if (!el) return;
  ensureJuiceStyles();
  el.classList.remove('kl-juice-pop');
  void el.offsetWidth;
  el.classList.add('kl-juice-pop');
}

export function animateCountUp(el, fromVal, toVal, { prefix = '', suffix = '', durationMs = 480 } = {}) {
  if (!el) return;
  const start = Math.round(Number(fromVal) || 0);
  const end = Math.round(Number(toVal) || 0);
  if (start === end) { el.textContent = `${prefix}${end}${suffix}`; return; }
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / durationMs);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = `${prefix}${Math.round(start + (end - start) * eased)}${suffix}`;
    if (p < 1) requestAnimationFrame(step);
    else popElement(el);
  };
  requestAnimationFrame(step);
}

function launchFlyingBatch({ fromEl, toEl, spriteUrl, fallbackIcon, count, onArrived, onDone }) {
  const startR = fromEl?.getBoundingClientRect?.() || { left: window.innerWidth * 0.5, top: window.innerHeight * 0.55, width: 0, height: 0 };
  const endR = toEl?.getBoundingClientRect?.() || { left: window.innerWidth - 110, top: 24, width: 0, height: 0 };
  const sx = startR.left + startR.width * 0.5;
  const sy = startR.top + startR.height * 0.5;
  const ex = endR.left + endR.width * 0.5;
  const ey = endR.top + endR.height * 0.5;
  const n = Math.max(1, Math.min(14, count));
  let finished = 0;

  for (let i = 0; i < n; i += 1) {
    const tok = document.createElement('div');
    tok.className = 'kl-fly-tok';
    if (spriteUrl) {
      const img = document.createElement('img');
      img.src = spriteUrl; img.alt = ''; img.draggable = false;
      tok.appendChild(img);
    } else {
      tok.textContent = fallbackIcon || '💎';
    }
    tok.style.left = '0px'; tok.style.top = '0px';
    document.body.appendChild(tok);

    const delay = i * 42;
    const dur = 500 + Math.random() * 140;
    const spreadX = (Math.random() - 0.5) * 44;
    const spreadY = (Math.random() - 0.5) * 28;
    const ctrlX = (sx + ex) * 0.5 + (Math.random() - 0.5) * 150;
    const ctrlY = Math.min(sy, ey) - 65 - Math.random() * 65;
    const tStart = performance.now() + delay;

    const anim = (now) => {
      if (now < tStart) { tok.style.opacity = '0'; requestAnimationFrame(anim); return; }
      const p = Math.min(1, (now - tStart) / dur);
      const u = 1 - p;
      const x = u * u * (sx + spreadX) + 2 * u * p * ctrlX + p * p * ex;
      const y = u * u * (sy + spreadY) + 2 * u * p * ctrlY + p * p * ey;
      const sc = 0.8 + Math.sin(p * Math.PI) * 0.55;
      tok.style.opacity = p > 0.88 ? String((1 - p) / 0.12) : '1';
      tok.style.transform = `translate3d(${(x - 13).toFixed(1)}px,${(y - 13).toFixed(1)}px,0) scale(${sc.toFixed(2)})`;
      if (p < 1) requestAnimationFrame(anim);
      else {
        tok.remove();
        finished += 1;
        if (finished === 1) { if (toEl) popElement(toEl); onArrived?.(); }
        if (finished === n) onDone?.();
      }
    };
    requestAnimationFrame(anim);
  }
}

export function flyTokensToTarget({ fromEl = null, toEl = null, icon = '💎', count = 6, onArrived = null, onDone = null } = {}) {
  ensureJuiceStyles();
  const spKey = EMOJI_TO_SPRITE[icon];
  if (!spKey) {
    launchFlyingBatch({ fromEl, toEl, spriteUrl: null, fallbackIcon: icon, count, onArrived, onDone });
    return;
  }
  loadCleanUiSprite(spKey, 128)
    .then((sp) => launchFlyingBatch({ fromEl, toEl, spriteUrl: sp?.url || null, fallbackIcon: icon, count, onArrived, onDone }))
    .catch(() => launchFlyingBatch({ fromEl, toEl, spriteUrl: null, fallbackIcon: icon, count, onArrived, onDone }));
}

export function flyCurrencyBurst({ fromEl = null, toEl = null, kind = 'coin', count = 8, onArrived = null, onDone = null } = {}) {
  flyTokensToTarget({ fromEl, toEl, icon: kind, count, onArrived, onDone });
}

export function staggerCards(container, selector = '.kl-gcard, .kl-mis-row, .kl-ccard, .bs-cat-card, .bs-item') {
  if (!container) return;
  ensureJuiceStyles();
  const els = container.querySelectorAll(selector);
  els.forEach((el, idx) => {
    el.style.animationDelay = `${Math.min(idx, 12) * 28}ms`;
    el.classList.add('kl-stagger-in');
  });
}

export function showFloatingBanner(text, { icon = '✨', durationMs = 2800 } = {}) {
  ensureJuiceStyles();
  document.querySelectorAll('.kl-float-banner').forEach((b) => b.remove());
  const el = document.createElement('div');
  el.className = 'kl-float-banner';
  el.innerHTML = `<span style="font-size:1.15rem;">${icon}</span><span>${String(text || '')}</span>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  window.setTimeout(() => { el.classList.remove('show'); window.setTimeout(() => el.remove(), 300); }, durationMs);
}