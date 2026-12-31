/**
 * Królestwo Leny v17.0 — Klaser 120 Kart Pokémon (ZERO duplikatów!) + EPICKIE Otwieranie Paczki!
 * Faza 1: SWIPE-TO-TEAR metaliczny Booster nad promieniami światła + iskry na <canvas>
 * Faza 2: Błysk eksplozji + stos zakrytych kart z aurą rzadkości -> Flip 3D + deszcz konfetti/gwiazd!
 */

import { loadPetState } from './petstate.js';
import {
  POKEMON_CARDS_CATALOG, TYPE_BADGE_MAP, getPokemonRarityMeta,
  getCardCollectionStats, openOnePokemonPack, pinPokemonCard
} from './pokemon_cards.js';
import { pauseAllThreeViewports, resumeAllThreeViewports } from './three_engine.js';
import { brawlIcon } from './brawl_icons.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticPou, hapticChest, hapticDropUpgrade } from './haptics.js';

const RARITY_TABS = Object.freeze([
  { id: 'all',      label: 'WSZYSTKIE' },
  { id: 'common',   label: 'ZWYKŁE' },
  { id: 'holo',     label: 'HOLO' },
  { id: 'ex_v',     label: 'V / ex' },
  { id: 'full_art', label: 'FULL ART' },
  { id: 'ultra',    label: 'TAG TEAM' }
]);

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ensureBinderStyles() {
  const old = document.getElementById('kl-pb-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-pb-styles';
  s.textContent = `
    .pb-ov { position:fixed; inset:0; z-index:10040; display:flex; flex-direction:column; color:#fff; background:radial-gradient(circle at 50% 18%, #2e1b6e 0%, #141740 58%, #090d24 100%); overflow:hidden; }
    .pb-top { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left)); background:#0c112e; border-bottom:2.5px solid #090d1f; }
    .pb-navbtn { appearance:none; width:40px; height:34px; border-radius:9px; border:2px solid #090d1f; background:linear-gradient(180deg,#3b66d4,#1d3b91); box-shadow:0 2.5px 0 #090d1f; display:flex; align-items:center; justify-content:center; cursor:pointer; }
    .pb-title { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.02rem; text-transform:uppercase; color:#fff; display:inline-flex; align-items:center; gap:7px; white-space:nowrap; }
    .pb-title span { color:#ffe84d; }
    .pb-pack-btn { appearance:none; display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 12px; border-radius:10px; border:2px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.76rem; box-shadow:0 2.5px 0 #7c3b04; cursor:pointer; white-space:nowrap; }
    .pb-pack-btn:disabled { opacity:.5; cursor:default; }
    .pb-tabs { flex:0 0 auto; display:flex; justify-content:center; gap:6px; padding:6px 10px 4px; overflow-x:auto; touch-action:pan-x; }
    .pb-tab { appearance:none; flex-shrink:0; border:2px solid #090d1f; border-radius:9px; padding:4px 10px; background:#192154; color:#dce6ff; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.7rem; cursor:pointer; box-shadow:0 2px 0 #090d1f; white-space:nowrap; }
    .pb-tab.active { background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; }
    .pb-body { flex:1 1 0%; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:8px max(12px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left)); }
    .pb-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(102px,1fr)); gap:9px; max-width:1060px; margin:0 auto; }
    .pb-slot { appearance:none; position:relative; aspect-ratio:63/88; border-radius:10px; border:2px solid #090d1f; background:#111633; padding:0; overflow:hidden; cursor:pointer; box-shadow:0 3.5px 0 #090d1f; }
    .pb-slot:active { transform:scale(0.96); }
    .pb-slot.owned { background:#1e293b; border-color:var(--rar-col,#ffe84d); }
    .pb-slot.rarity-holo::after, .pb-slot.rarity-ex_v::after, .pb-slot.rarity-full_art::after, .pb-slot.rarity-ultra::after {
      content:''; position:absolute; inset:0; pointer-events:none; mix-blend-mode:screen;
      background:linear-gradient(120deg, transparent 22%, rgba(255,255,255,.3) 48%, rgba(125,211,252,.22) 56%, transparent 78%);
      background-size:220% 100%; animation:pbSheen 3.6s linear infinite;
    }
    .pb-slot.rarity-ultra::after { background:linear-gradient(120deg, transparent 15%, rgba(255,232,77,.48) 42%, rgba(244,114,182,.42) 55%, rgba(92,225,255,.45) 68%, transparent 85%); animation-duration:2.3s; }
    .pb-slot.pinned { box-shadow:0 0 0 2px #ffe84d, 0 0 14px rgba(255,232,77,.65), 0 3.5px 0 #090d1f; }
    @keyframes pbSheen { 0% { background-position:200% 0; } 100% { background-position:-200% 0; } }
    .pb-slot img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-slot-miss { width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; color:#64748b; padding:5px; text-align:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.58rem; }
    .pb-slot-pin { position:absolute; top:3px; left:3px; z-index:2; background:#090d1f; border-radius:6px; padding:0 3px; font-size:0.6rem; }
    .pb-slot-lbl { position:absolute; left:0; right:0; bottom:0; z-index:2; background:linear-gradient(0deg,rgba(9,13,31,.94),rgba(9,13,31,0)); padding:10px 3px 3px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.56rem; color:#fff; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    /* Pełnoekranowa scena otwierania Paczki & Inspekcji 3D */
    .pb-insp-bg { position:fixed; inset:0; z-index:10050; overflow:hidden; background:radial-gradient(circle at 50% 48%, var(--pk-glow,#2d1f73) 0%, #0d1030 56%, #050714 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:12px; gap:12px; transition:background .35s ease; }
    .pb-rays { position:absolute; left:50%; top:50%; width:160vmax; height:160vmax; transform:translate(-50%,-50%); pointer-events:none; opacity:.22; background:repeating-conic-gradient(from 0deg, #ffe84d 0deg 6deg, transparent 6deg 22deg); animation:pbSpinRays 26s linear infinite; -webkit-mask-image:radial-gradient(circle, #000 0%, transparent 55%); mask-image:radial-gradient(circle, #000 0%, transparent 55%); }
    @keyframes pbSpinRays { from { transform:translate(-50%,-50%) rotate(0deg); } to { transform:translate(-50%,-50%) rotate(360deg); } }
    .pb-fx-cv { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:1; }
    .pb-flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; z-index:20; transition:opacity .28s ease-out; }
    .pb-flash.on { opacity:.92; transition:none; }
    .pb-scene { position:relative; z-index:4; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; width:100%; }
    /* SWIPE-TO-TEAR Metallic Booster Pack */
    .pb-pack3d { position:relative; width:178px; height:244px; touch-action:none; cursor:grab; filter:drop-shadow(0 18px 28px rgba(0,0,0,.65)); }
    .pb-pack-body { position:absolute; inset:34px 0 0 0; border-radius:0 0 18px 18px; border:4px solid #090d1f; border-top:none; background:linear-gradient(155deg, #ffe84d 0%, #f59e0b 14%, #7c3aed 48%, #1d4ed8 86%, #0ea5e9 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; overflow:hidden; }
    .pb-pack-body::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg, transparent 20%, rgba(255,255,255,.38) 46%, rgba(92,225,255,.26) 58%, transparent 78%); background-size:220% 100%; animation:pbSheen 2.4s linear infinite; pointer-events:none; }
    .pb-pack-top { position:absolute; top:0; left:0; right:0; height:38px; border-radius:16px 16px 0 0; border:4px solid #090d1f; border-bottom:3px dashed #ffe84d; background:linear-gradient(90deg, #f59e0b, #ffe84d 50%, #f59e0b); display:flex; align-items:center; justify-content:center; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.66rem; color:#090d1f; letter-spacing:1px; transform-origin:left center; transition:transform .38s cubic-bezier(.3,.9,.2,1), opacity .38s ease; }
    .pb-pack-top.ripped { transform:translate(140px, -90px) rotate(36deg) scale(.85); opacity:0; }
    .pb-tear-seam { position:absolute; top:32px; left:-6px; right:-6px; height:10px; background:linear-gradient(90deg, #fff 0%, #ffe84d 50%, #fff 100%); box-shadow:0 0 18px #ffe84d; transform-origin:left center; pointer-events:none; border-radius:99px; }
    .pb-swipe-hint { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; color:#ffe84d; text-shadow:0 2px 0 #090d1f; animation:bsBobDrop 1.2s ease-in-out infinite; }
    /* Stos 2 kart z epickim Flip 3D */
    .pb-stack { position:relative; width:212px; height:296px; perspective:1100px; touch-action:none; }
    .pb-stack-item { position:absolute; inset:0; transform-style:preserve-3d; transition:transform .56s cubic-bezier(.2,1.25,.35,1), opacity .3s ease; cursor:pointer; }
    .pb-stack-item.under { transform:translate(10px, 8px) scale(0.94) rotate(3deg); opacity:.86; pointer-events:none; }
    .pb-stack-item.out { transform:translate(-160%, -18%) rotate(-24deg) scale(.9); opacity:0; pointer-events:none; }
    .pb-stack-item.flipped { transform:rotateY(180deg) scale(1.04); }
    .pb-face { position:absolute; inset:0; border-radius:15px; overflow:hidden; backface-visibility:hidden; -webkit-backface-visibility:hidden; border:4px solid var(--rar-col,#ffe84d); box-shadow:0 0 32px var(--rar-col,#ffe84d), 0 10px 0 #090d1f; }
    .pb-face-back { background:linear-gradient(155deg,#1e3a8a,#0f172a); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
    .pb-face-front { transform:rotateY(180deg); background:#0f172a; }
    .pb-face-front img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-rar-banner { padding:4px 14px; border-radius:999px; border:2.5px solid #090d1f; background:var(--rar-col,#ffe84d); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; box-shadow:0 3px 0 #090d1f; }
    /* Inspekcja */
    .pb-insp-row { display:flex; align-items:center; justify-content:center; gap:20px; flex-wrap:wrap; position:relative; z-index:4; }
    .pb-holo-wrap { perspective:900px; touch-action:none; }
    .pb-holo-card { position:relative; width:min(58vw, 240px); aspect-ratio:63/88; border-radius:14px; overflow:hidden; border:3px solid var(--rar-col,#ffe84d); box-shadow:0 12px 28px rgba(0,0,0,.62), 0 0 24px var(--rar-col,#ffe84d); transform-style:preserve-3d; transition:transform 110ms ease-out; background:#0f172a; }
    .pb-holo-card img { width:100%; height:100%; object-fit:cover; display:block; }
    .pb-holo-shine { position:absolute; inset:0; pointer-events:none; mix-blend-mode:color-dodge; opacity:0; transition:opacity .16s; }
    .pb-holo-card.rarity-common .pb-holo-shine { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.18), transparent 60%); }
    .pb-holo-card.rarity-holo .pb-holo-shine { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.55), rgba(56,189,248,.32) 34%, transparent 68%); }
    .pb-holo-card.rarity-ex_v .pb-holo-shine { background:radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,255,255,.72), rgba(192,132,252,.45) 30%, rgba(56,189,248,.35) 56%, transparent 76%); }
    .pb-holo-card.rarity-full_art .pb-holo-shine { background:conic-gradient(from 0deg at var(--mx,50%) var(--my,50%), rgba(255,100,200,.45), rgba(255,232,77,.42), rgba(92,225,255,.45), rgba(74,222,128,.4), rgba(255,100,200,.45)); }
    .pb-holo-card.rarity-ultra .pb-holo-shine { background:conic-gradient(from 45deg at var(--mx,50%) var(--my,50%), #ffe84d, #ff6ad5, #5ce1ff, #4ade80, #c084fc, #ffe84d); }
    .pb-insp-info { max-width:265px; display:flex; flex-direction:column; gap:8px; color:#fff; }
    .pb-insp-btn { appearance:none; border:2.5px solid #090d1f; border-radius:11px; padding:9px 18px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; cursor:pointer; background:linear-gradient(180deg,#3b66d4,#1d3b91); color:#fff; box-shadow:0 3.5px 0 #090d1f; }
    .pb-insp-btn.gold { background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; box-shadow:0 3.5px 0 #7c3b04; }
    .pb-sum-row { display:flex; gap:16px; justify-content:center; align-items:center; flex-wrap:wrap; }
    .pb-sum-card { width:136px; aspect-ratio:63/88; border-radius:12px; overflow:hidden; border:3px solid var(--rar-col,#ffe84d); box-shadow:0 0 22px var(--rar-col,#ffe84d), 0 6px 0 #090d1f; }
    .pb-sum-card img { width:100%; height:100%; object-fit:cover; display:block; }
    @media (max-height: 430px) { .pb-grid { grid-template-columns:repeat(auto-fill,minmax(84px,1fr)); gap:6px; } .pb-holo-card { width:172px; } .pb-pack3d { width:146px; height:200px; } .pb-stack { width:152px; height:212px; } .pb-sum-card { width:112px; } }
    @media (prefers-reduced-motion: reduce) { .pb-slot::after, .pb-rays { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

function attachHoloTilt(wrap, card, rarity) {
  const shine = card.querySelector('.pb-holo-shine');
  const maxOp = rarity === 'common' ? '0.45' : (rarity === 'holo' ? '0.78' : '0.94');
  const setTilt = (cx, cy) => {
    const r = card.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
    const py = Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height)));
    card.style.transform = `rotateX(${((0.5 - py) * 26).toFixed(1)}deg) rotateY(${((px - 0.5) * 30).toFixed(1)}deg) scale(1.04)`;
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    if (shine) shine.style.opacity = maxOp;
  };
  const reset = () => { card.style.transform = 'rotateX(0deg) rotateY(0deg) scale(1)'; if (shine) shine.style.opacity = '0'; };
  wrap.addEventListener('pointermove', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerdown', (e) => setTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerup', reset);
  wrap.addEventListener('pointerleave', reset);
}

function createParticleCanvas(parent) {
  const cv = document.createElement('canvas'); cv.className = 'pb-fx-cv'; parent.appendChild(cv);
  const ctx = cv.getContext('2d');
  const parts = [];
  let raf = 0; let stopped = false; let prev = performance.now();
  const resize = () => { cv.width = window.innerWidth || 800; cv.height = window.innerHeight || 400; };
  resize(); window.addEventListener('resize', resize, { passive: true });
  const loop = (now) => {
    if (stopped) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.04, Math.max(0.001, (now - prev) / 1000)); prev = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col;
      if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  };
  raf = requestAnimationFrame(loop);
  return {
    burst(count, cols, power = 320, cx = cv.width / 2, cy = cv.height / 2) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = power * (0.35 + Math.random() * 0.85);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: 380, r: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: 0.9 + Math.random() * 0.7, max: 1.5, col: cols[i % cols.length], shape: i % 2 === 0 ? 'rect' : 'dot' });
      }
    },
    destroy() { stopped = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); }
  };
}

function renderCardImgOrFb(card) {
  const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
  return `<img src="${escapeHtml(card.img)}" alt="${escapeHtml(card.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="pb-slot-miss" style="display:none;color:${tp.col};"><span style="font-size:1.6rem;">${tp.ico}</span><span>${escapeHtml(card.name)}</span></div>`;
}

export function openPokemonPackModal({ consumeInventory = true, onDone = null } = {}) {
  ensureBinderStyles();
  const res = openOnePokemonPack({ consumeInventory });
  if (!res.ok) return false;
  if (isCloudConfigured()) syncPetState().catch(() => {});

  const bg = document.createElement('div'); bg.className = 'pb-insp-bg';
  bg.innerHTML = `<div class="pb-rays"></div><div class="pb-flash" id="pb-flash"></div><div class="pb-scene" id="pb-scene"></div>`;
  document.body.appendChild(bg);
  const fx = createParticleCanvas(bg);
  const flashEl = bg.querySelector('#pb-flash');
  const sceneEl = bg.querySelector('#pb-scene');
  const doFlash = () => { flashEl.classList.add('on'); window.setTimeout(() => flashEl.classList.remove('on'), 60); };
  const closeAll = () => { fx.destroy(); bg.remove(); onDone?.(); };

  if (res.jackpot) {
    hapticChest(); fx.burst(60, ['#ffe84d', '#5ce1ff', '#ff6ad5', '#4ade80'], 380);
    sceneEl.innerHTML = `<div class="pb-title" style="font-size:1.3rem;">👑 PEŁNY KLASER 120/120!</div><div style="font-size:0.9rem;color:#fde68a;font-weight:800;">Jackpot: +250 🪙 &bull; +120 ⚡!</div><button type="button" class="pb-insp-btn gold" id="pb-jp-ok">SUPER!</button>`;
    sceneEl.querySelector('#pb-jp-ok')?.addEventListener('click', () => { hapticTap(); closeAll(); });
    return true;
  }

  // FAZA 1 — SWIPE-TO-TEAR Booster Pack!
  function renderSealed() {
    let tearPct = 0; let tearing = false; let ripped = false; let startX = 0;
    sceneEl.innerHTML = `
      <div class="pb-title" style="font-size:1.15rem;">${brawlIcon('pack', 26)} BOOSTER <span>POKÉMON</span></div>
      <div class="pb-pack3d" id="pb-pack3d">
        <div class="pb-pack-body">
          ${brawlIcon('pokecard', 74)}
          <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.86rem;text-shadow:0 2px 0 #090d1f;">${res.pulled.length} NOWE KARTY!</span>
        </div>
        <div class="pb-pack-top" id="pb-pack-top">PRZECIĄGNIJ ▶▶▶</div>
        <div class="pb-tear-seam" id="pb-seam" style="transform:scaleX(0);"></div>
      </div>
      <div class="pb-swipe-hint">✂️ PRZECIĄGNIJ PALCEM PO ZŁOTYM PASKU (lub stuknij 3×)!</div>`;

    const packEl = sceneEl.querySelector('#pb-pack3d');
    const topEl = sceneEl.querySelector('#pb-pack-top');
    const seamEl = sceneEl.querySelector('#pb-seam');
    let taps = 0;

    const triggerRip = () => {
      if (ripped) return; ripped = true;
      seamEl.style.transform = 'scaleX(1)';
      topEl.classList.add('ripped');
      hapticChest(); doFlash();
      fx.burst(75, ['#ffe84d', '#ffffff', '#ff6ad5', '#5ce1ff', '#c084fc'], 420);
      window.setTimeout(renderStack, 380);
    };

    packEl.addEventListener('pointerdown', (e) => {
      tearing = true; startX = e.clientX; taps += 1;
      hapticDropUpgrade();
      fx.burst(12, ['#ffe84d', '#fff'], 180, e.clientX, e.clientY);
      if (taps >= 3) triggerRip();
      else seamEl.style.transform = `scaleX(${Math.max(tearPct, taps / 3).toFixed(2)})`;
    });
    packEl.addEventListener('pointermove', (e) => {
      if (!tearing || ripped) return;
      const dist = e.clientX - startX;
      tearPct = Math.max(tearPct, Math.min(1, dist / 120));
      seamEl.style.transform = `scaleX(${tearPct.toFixed(2)})`;
      if (Math.random() < 0.4) fx.burst(3, ['#ffe84d', '#fff'], 120, e.clientX, e.clientY);
      if (tearPct >= 0.85) triggerRip();
    });
    window.addEventListener('pointerup', () => { tearing = false; }, { once: false });
  }

  // FAZA 2 — STOS KART Z EPICKIM FLIPEM 3D I WYBUCHEM KONFETTI WG RZADKOŚCI!
  let idx = 0;
  function renderStack() {
    if (idx >= res.pulled.length) { renderSummary(); return; }
    const cur = res.pulled[idx];
    const next = res.pulled[idx + 1] || null;
    const isMega = cur.card.rarity === 'ultra' || cur.card.rarity === 'full_art';
    const rarLbl = cur.card.rarity === 'ultra' ? 'TAG TEAM GX • GOLD!' : cur.rarityMeta.label;
    bg.style.setProperty('--pk-glow', cur.rarityMeta.col + '55');
    let flipped = false;

    sceneEl.innerHTML = `
      <div class="pb-rar-banner" id="pb-rban" style="--rar-col:${cur.rarityMeta.col};opacity:0;transition:opacity .25s;">${rarLbl}</div>
      <div class="pb-stack">
        ${next ? `<div class="pb-stack-item under" style="--rar-col:${next.rarityMeta.col};"><div class="pb-face pb-face-back">${brawlIcon('pokecard', 54)}</div></div>` : ''}
        <div class="pb-stack-item" id="pb-top-card" style="--rar-col:${cur.rarityMeta.col};">
          <div class="pb-face pb-face-back">
            <span style="font-size:3rem;color:#ffe84d;">?</span>
            <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:${cur.rarityMeta.col};">KARTA ${idx + 1}/${res.pulled.length}</span>
          </div>
          <div class="pb-face pb-face-front">${renderCardImgOrFb(cur.card)}</div>
        </div>
      </div>
      <div class="pb-swipe-hint" id="pb-sh">✨ STUKNIJ KARTĘ, ABY ODKRYĆ!</div>`;

    const topCard = sceneEl.querySelector('#pb-top-card');
    const rban = sceneEl.querySelector('#pb-rban');
    const sh = sceneEl.querySelector('#pb-sh');

    topCard.addEventListener('click', () => {
      if (!flipped) {
        flipped = true;
        topCard.classList.add('flipped');
        rban.style.opacity = '1';
        sh.textContent = `🎉 ${cur.card.name} — stuknij, by przejść dalej!`;
        if (isMega) {
          hapticChest(); doFlash();
          fx.burst(95, ['#ffe84d', '#ff6ad5', '#5ce1ff', '#4ade80', '#ffffff'], 460);
        } else if (cur.card.rarity === 'ex_v') {
          hapticChest();
          fx.burst(55, ['#c084fc', '#ffe84d', '#5ce1ff'], 360);
        } else {
          hapticPou();
          fx.burst(28, [cur.rarityMeta.col, '#ffffff'], 260);
        }
      } else {
        topCard.classList.add('out');
        hapticTap();
        idx += 1;
        window.setTimeout(renderStack, 280);
      }
    });
  }

  function renderSummary() {
    bg.style.setProperty('--pk-glow', '#2d1f73');
    sceneEl.innerHTML = `
      <div class="pb-title" style="font-size:1.2rem;">✨ DODANO DO KLASERA!</div>
      <div class="pb-sum-row">
        ${res.pulled.map((p) => `<div style="display:flex;flex-direction:column;align-items:center;gap:5px;--rar-col:${p.rarityMeta.col};">
          <div class="pb-sum-card">${renderCardImgOrFb(p.card)}</div>
          <span style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.72rem;color:${p.rarityMeta.col};">${escapeHtml(p.card.name)}</span>
        </div>`).join('')}
      </div>
      <button type="button" class="pb-insp-btn gold" id="pb-sum-ok">SUPER! DALEJ</button>`;
    sceneEl.querySelector('#pb-sum-ok')?.addEventListener('click', () => { hapticTap(); closeAll(); });
  }

  renderSealed();
  return true;
}

export function openPokemonBinder({ onChanged = null, onClose = null } = {}) {
  ensureBinderStyles();
  pauseAllThreeViewports();

  let filter = 'all';
  const overlay = document.createElement('div'); overlay.className = 'pb-ov';
  document.body.appendChild(overlay);
  const finishClose = () => { overlay.remove(); resumeAllThreeViewports(); onClose?.(); };

  function openInspector(card, isPinned) {
    hapticTap();
    const rar = getPokemonRarityMeta(card.rarity);
    const tp = TYPE_BADGE_MAP[card.type] || TYPE_BADGE_MAP.normal;
    const rarText = card.rarity === 'ultra' ? 'TAG TEAM GX • GOLD' : rar.label;
    const bg = document.createElement('div'); bg.className = 'pb-insp-bg';
    bg.innerHTML = `<div class="pb-rays"></div><div class="pb-insp-row">
      <div class="pb-holo-wrap" id="pb-holo-wrap">
        <div class="pb-holo-card rarity-${card.rarity}" id="pb-holo-card" style="--rar-col:${rar.col};">
          ${renderCardImgOrFb(card)}
          <div class="pb-holo-shine"></div>
        </div>
      </div>
      <div class="pb-insp-info">
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.74rem;color:${rar.col};">${rarText} &bull; ${escapeHtml(card.seriesLabel)}</div>
        <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:1.3rem;">${escapeHtml(card.name)}</div>
        <div style="font-size:0.84rem;color:#cbd5e1;">${tp.ico} Typ: ${tp.label} &bull; <b>W klaserze ✓</b></div>
        <div style="font-size:0.74rem;color:#93c5fd;">✨ Przesuwaj palcem po karcie, żeby zobaczyć efekt 3D Holo!</div>
        <button type="button" class="pb-insp-btn ${isPinned ? '' : 'gold'}" id="pb-pin-btn">${isPinned ? '✓ PRZYPIĘTA W PROFILU' : '📌 PRZYPNIJ W PROFILU'}</button>
        <button type="button" class="pb-insp-btn" id="pb-insp-close">ZAMKNIJ</button>
      </div>
    </div>`;
    document.body.appendChild(bg);
    attachHoloTilt(bg.querySelector('#pb-holo-wrap'), bg.querySelector('#pb-holo-card'), card.rarity);
    bg.querySelector('#pb-pin-btn')?.addEventListener('click', () => {
      hapticChest(); pinPokemonCard(isPinned ? null : card.id);
      if (isCloudConfigured()) syncPetState().catch(() => {});
      onChanged?.(); bg.remove(); render();
    });
    bg.querySelector('#pb-insp-close')?.addEventListener('click', () => { hapticTap(); bg.remove(); });
  }

  function render() {
    const pet = loadPetState();
    const stats = getCardCollectionStats(pet);
    const owned = pet?.pokemonCards?.owned || {};
    const list = filter === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((c) => c.rarity === filter);

    overlay.innerHTML = `
      <div class="pb-top">
        <button type="button" class="pb-navbtn" id="pb-back" aria-label="Wstecz">${brawlIcon('back', 20)}</button>
        <div class="pb-title">${brawlIcon('pokecard', 24)} KLASER <span>${stats.uniqueOwned}/${stats.totalCatalog}</span></div>
        <button type="button" class="pb-pack-btn" id="pb-open-pack" ${stats.unopenedPacks <= 0 ? 'disabled' : ''}>${brawlIcon('pack', 18)} PACZKA ×${stats.unopenedPacks}</button>
      </div>
      <div class="pb-tabs">
        ${RARITY_TABS.map((t) => {
          const tList = t.id === 'all' ? POKEMON_CARDS_CATALOG : POKEMON_CARDS_CATALOG.filter((x) => x.rarity === t.id);
          const tOwn = tList.filter((x) => (owned[x.id] || 0) > 0).length;
          return `<button type="button" class="pb-tab ${filter === t.id ? 'active' : ''}" data-pf="${t.id}">${t.label} (${tOwn}/${tList.length})</button>`;
        }).join('')}
      </div>
      <div class="pb-body">
        <div class="pb-grid">
          ${list.map((card) => {
            const cnt = owned[card.id] || 0;
            const rar = getPokemonRarityMeta(card.rarity);
            const isPin = stats.pinnedCardId === card.id;
            if (cnt <= 0) {
              return `<div class="pb-slot" style="--rar-col:${rar.col};"><div class="pb-slot-miss"><span style="font-size:1.3rem;">?</span><span>${escapeHtml(card.name)}</span></div></div>`;
            }
            return `<button type="button" class="pb-slot owned rarity-${card.rarity} ${isPin ? 'pinned' : ''}" data-card="${card.id}" style="--rar-col:${rar.col};">
              ${isPin ? '<span class="pb-slot-pin">📌</span>' : ''}
              ${renderCardImgOrFb(card)}
              <span class="pb-slot-lbl">${escapeHtml(card.name)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;

    overlay.querySelector('#pb-back')?.addEventListener('click', () => { hapticTap(); finishClose(); });
    overlay.querySelector('#pb-open-pack')?.addEventListener('click', () => openPokemonPackModal({ consumeInventory: true, onDone: () => { onChanged?.(); render(); } }));
    overlay.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { hapticTap(); filter = b.dataset.pf; render(); }));
    overlay.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
      const card = POKEMON_CARDS_CATALOG.find((x) => x.id === b.dataset.card);
      if (card) openInspector(card, stats.pinnedCardId === card.id);
    }));
  }

  render();
}