/**
 * Królestwo Leny v16.0 — ULTRA-HD Silnik 2.5D (maxDim 1536 + Rim-Light Portalu + Cień Kontaktowy!)
 * Zero rozmycia na ekranach HiDPI (Xiaomi 17) | Zsynchronizowane Sztuczki Pary | 100% cisza
 */

import { clamp } from './storage.js';
import { getActiveHeroAndHelper } from './roster.js';
import { pauseAllThreeViewports } from './three_engine.js';
import { createChromaVideoLayer } from './chroma_video.js';

export const STAGE_ASSETS = Object.freeze({
  bgPortal: './assets/img/stage_portal.png',
  lenaBase: './assets/img/lena_base.png',
  piorunBase: './assets/img/piorun_base.png'
});

const PAIR_TRICK_KEYS = new Set(['duo_wave', 'pet_helper', 'high_paw', 'duo_dance', 'super_pose']);
const spriteCache = new Map();
const rawImageCache = new Map();

function loadImageEl(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function removeOuterLightBackground(img) {
  // ULTRA-HD: 1536px zamiast dawnych 960px — natywna ostrość na Xiaomi 17!
  const maxDim = 1536;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { url: img.src, canvas: null };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  let imgData;
  try { imgData = ctx.getImageData(0, 0, w, h); }
  catch { return { url: img.src, canvas: cv }; }

  const d = imgData.data;
  const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
  let transp = 0; let bgR = 0; let bgG = 0; let bgB = 0;
  for (let i = 0; i < corners.length; i += 1) {
    const o = corners[i] * 4;
    if (d[o + 3] < 245) transp += 1;
    bgR += d[o]; bgG += d[o + 1]; bgB += d[o + 2];
  }
  if (transp >= 2) return { url: img.src, canvas: cv };
  bgR = Math.round(bgR / 4); bgG = Math.round(bgG / 4); bgB = Math.round(bgB / 4);
  const bgLum = (bgR + bgG + bgB) / 3;
  const bgSat = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
  if (bgLum < 188 || bgSat > 32) return { url: img.src, canvas: cv };

  const isBgPixel = (idx) => {
    const o = idx * 4;
    if (d[o + 3] < 20) return true;
    const r = d[o]; const g = d[o + 1]; const b = d[o + 2];
    const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return diff <= 50 && sat <= 32;
  };

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0; let tail = 0;
  const push = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx] || !isBgPixel(idx)) return;
    visited[idx] = 1; queue[tail++] = idx;
  };
  for (let x = 0; x < w; x += 1) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y += 1) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w; const y = (idx - x) / w;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      if (!(visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w])) continue;
      const o = idx * 4;
      const diff = Math.abs(d[o] - bgR) + Math.abs(d[o + 1] - bgG) + Math.abs(d[o + 2] - bgB);
      const sat = Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]);
      if (diff < 92 && sat < 40) {
        d[o + 3] = Math.round(d[o + 3] * clamp((diff - 35) / 57, 0.14, 1, 1));
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  let outUrl = img.src;
  try { outUrl = cv.toDataURL('image/png'); } catch { outUrl = img.src; }
  return { url: outUrl, canvas: cv };
}

export function getCleanSpriteUrl(src) {
  if (!src) return Promise.resolve(null);
  if (spriteCache.has(src)) return spriteCache.get(src);
  const p = loadImageEl(src).then((img) => {
    if (!img) return null;
    const cleaned = removeOuterLightBackground(img);
    rawImageCache.set(src, cleaned.canvas || img);
    return cleaned.url;
  });
  spriteCache.set(src, p);
  return p;
}

function makeSpring(k = 240, d = 17) {
  return {
    v: 0, target: 0, vel: 0, k, d,
    step(dt) {
      const f = -this.k * (this.v - this.target) - this.d * this.vel;
      this.vel += f * dt;
      this.v += this.vel * dt;
      return this.v;
    }
  };
}

function ensureStage25DStyles() {
  const existing = document.getElementById('kl-s25-styles');
  if (existing) existing.remove();
  const s = document.createElement('style'); s.id = 'kl-s25-styles';
  s.textContent = `
    .s25-root { position:absolute; inset:0; overflow:hidden; background:#091d5c; touch-action:none; user-select:none; -webkit-user-select:none; }
    .s25-bg { position:absolute; inset:-4%; background-size:cover; background-position:center 55%; background-repeat:no-repeat; will-change:transform,filter; transition:filter .4s ease; }
    .s25-bg.mood-day { filter:brightness(1.08) saturate(1.14) contrast(1.03); }
    .s25-bg.mood-sunset { filter:brightness(1.01) saturate(1.14) sepia(0.06) contrast(1.04); }
    .s25-bg.mood-night { filter:brightness(0.84) saturate(1.24) contrast(1.05); }
    .s25-bg.mood-sleep { filter:brightness(0.48) saturate(0.82); }
    .s25-vignette { position:absolute; inset:0; pointer-events:none; background:radial-gradient(ellipse 68% 72% at 50% 50%, rgba(0,0,0,0) 44%, rgba(5,12,38,0.44) 100%); }
    .s25-halo { position:absolute; left:50%; top:46%; width:min(62vh,510px); height:min(62vh,510px); transform:translate(-50%,-50%); border-radius:50%; pointer-events:none; background:radial-gradient(circle, rgba(165,243,255,0.48) 0%, rgba(125,211,252,0.18) 40%, rgba(255,255,255,0) 70%); animation:s25Halo 4s ease-in-out infinite; mix-blend-mode:screen; }
    @keyframes s25Halo { 0%,100% { transform:translate(-50%,-50%) scale(0.95); opacity:0.7; } 50% { transform:translate(-50%,-50%) scale(1.08); opacity:0.98; } }
    .s25-rays { position:absolute; left:50%; top:44%; width:min(92vh,720px); height:min(92vh,720px); transform:translate(-50%,-50%); pointer-events:none; opacity:0.13; background:repeating-conic-gradient(from 0deg, rgba(224,242,254,0.75) 0deg 8deg, rgba(255,255,255,0) 8deg 24deg); -webkit-mask-image:radial-gradient(circle, #000 0%, rgba(0,0,0,0) 64%); mask-image:radial-gradient(circle, #000 0%, rgba(0,0,0,0) 64%); animation:s25Rays 38s linear infinite; mix-blend-mode:screen; }
    @keyframes s25Rays { from { transform:translate(-50%,-50%) rotate(0deg); } to { transform:translate(-50%,-50%) rotate(360deg); } }
    .s25-fx-cv { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:6; }
    .s25-stage { position:absolute; inset:0; display:flex; align-items:flex-end; justify-content:center; padding-bottom:clamp(42px, 9vh, 80px); z-index:3; pointer-events:none; will-change:transform; overflow:visible; }
    .s25-actors { position:relative; display:flex; align-items:flex-end; justify-content:center; height:min(74vh, 450px); overflow:visible; }
    .s25-hero-wrap { position:relative; height:100%; aspect-ratio:1/1; pointer-events:auto; cursor:pointer; z-index:3; overflow:visible; -webkit-tap-highlight-color:transparent; }
    .s25-pet-wrap { position:relative; height:42%; aspect-ratio:1/1; margin-left:-12%; margin-bottom:2%; pointer-events:auto; cursor:pointer; z-index:4; overflow:visible; -webkit-tap-highlight-color:transparent; }
    /* Wyraźny, twardszy cień kontaktowy — postacie stoją stabilnie na podłodze areny! */
    .s25-shadow { position:absolute; bottom:3.5%; left:50%; width:50%; height:10%; border-radius:50%; transform:translateX(-50%); background:radial-gradient(ellipse, rgba(6,10,32,0.72) 0%, rgba(6,10,32,0.34) 48%, rgba(6,10,32,0) 76%); pointer-events:none; will-change:transform,opacity; }
    .s25-shadow.pet { width:58%; height:13%; bottom:1.5%; }
    .s25-ring { position:absolute; bottom:5%; left:50%; width:52%; height:13%; border-radius:50%; border:3px solid #ffe866; opacity:0; transform:translateX(-50%) scale(0.4); pointer-events:none; }
    .s25-ring.pet { bottom:2%; width:62%; height:15%; border-color:#7ef3ff; }
    .s25-ring.go { animation:s25RingOut .5s cubic-bezier(.16,.88,.32,1) forwards; }
    @keyframes s25RingOut { 0% { opacity:0.9; transform:translateX(-50%) scale(0.42); } 100% { opacity:0; transform:translateX(-50%) scale(1.72); } }
    /* Rim-light dopasowany do błękitnego portalu za plecami Leny i Pioruna! */
    .s25-rig { position:absolute; inset:0; overflow:visible; transform-origin:50% 94%; will-change:transform,filter; }
    .s25-rig.mood-sunset { filter:contrast(1.03) saturate(1.05) drop-shadow(0 -2px 8px rgba(255,214,130,0.30)) drop-shadow(0 6px 10px rgba(6,10,32,0.22)); }
    .s25-rig.mood-day    { filter:contrast(1.04) saturate(1.06) drop-shadow(0 -2px 10px rgba(145,235,255,0.42)) drop-shadow(0 6px 10px rgba(6,10,32,0.22)); }
    .s25-rig.mood-night  { filter:contrast(1.05) saturate(1.08) brightness(0.97) drop-shadow(0 -2px 12px rgba(125,211,252,0.52)) drop-shadow(0 6px 10px rgba(6,10,32,0.28)); }
    .s25-rig.mood-sleep  { filter:brightness(0.82) saturate(0.88); }
    .s25-layer { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:center bottom; pointer-events:none; transition:opacity 220ms ease-out; image-rendering:auto; }
    .s25-layer.hidden { opacity:0; }
    .s25-layer.shown { opacity:1; }
    .s25-badge-fb { position:absolute; inset:14% 12% 10%; border-radius:50%; background:radial-gradient(circle at 35% 30%, #ffe84d, #e88d12); border:3px solid #090d1f; box-shadow:0 5px 0 #090d1f; display:flex; align-items:center; justify-content:center; font-size:clamp(3.2rem, 11vh, 5.2rem); pointer-events:none; }
    .s25-badge-fb.pet { inset:10%; font-size:clamp(2rem, 7vh, 3.2rem); background:radial-gradient(circle at 35% 30%, #5ce1ff, #1d64e8); }
    .s25-flash { position:absolute; inset:8%; border-radius:50%; pointer-events:none; opacity:0; background:radial-gradient(circle, rgba(255,255,255,0.65) 0%, rgba(255,236,128,0.22) 45%, rgba(255,255,255,0) 72%); mix-blend-mode:screen; transition:opacity 180ms ease; }
    .s25-flash.on { opacity:0.85; }
    .s25-pop-ico { position:absolute; font-size:clamp(1.35rem,3.2vw,1.95rem); pointer-events:none; z-index:8; animation:s25FloatUp 1.05s cubic-bezier(.15,.85,.35,1) forwards; filter:drop-shadow(0 2px 0 rgba(9,13,31,.45)); }
    @keyframes s25FloatUp { 0% { opacity:0; transform:translate(-50%, 0) scale(0.45) rotate(-10deg); } 22% { opacity:1; transform:translate(-50%, -22px) scale(1.2) rotate(6deg); } 100% { opacity:0; transform:translate(-50%, -94px) scale(0.86) rotate(-4deg); } }
    @media (max-height: 430px) { .s25-stage { padding-bottom:32px; } .s25-actors { height:min(75vh, 320px); } }
  `;
  document.head.appendChild(s);
}

export function mountStage25D(host, callbacks = {}) {
  if (!host) return null;
  ensureStage25DStyles();
  try { pauseAllThreeViewports(); } catch { /* ignore */ }

  let destroyed = false; let rafId = 0;
  let happyTimer = 0; let comboTimer = 0;
  let pointerX = 0; let pointerY = 0; let smoothX = 0; let smoothY = 0;
  let activePose = 'idle'; let lastMoodKey = '';
  let clock = 0; let rubbing = false; let lastRubFx = 0;
  let spinMode = null; let spinT = 0; let pairAnim = null; let rosterSignature = '';
  let heroImgActiveKey = STAGE_ASSETS.lenaBase; let petImgActiveKey = STAGE_ASSETS.piorunBase;

  const hY = makeSpring(250, 14);
  const hSx = makeSpring(310, 15); hSx.v = 1; hSx.target = 1;
  const hSy = makeSpring(310, 15); hSy.v = 1; hSy.target = 1;
  const hRot = makeSpring(210, 13); const hX = makeSpring(180, 14);
  const pY = makeSpring(270, 14);
  const pSx = makeSpring(330, 15); pSx.v = 1; pSx.target = 1;
  const pSy = makeSpring(330, 15); pSy.v = 1; pSy.target = 1;
  const pRot = makeSpring(220, 13); const pX = makeSpring(190, 14);

  host.innerHTML = `
    <div class="s25-root" id="s25-root">
      <div class="s25-bg mood-sunset" id="s25-bg"></div>
      <div class="s25-rays"></div>
      <div class="s25-halo" id="s25-halo"></div>
      <div class="s25-vignette"></div>
      <div class="s25-stage" id="s25-stage">
        <div class="s25-actors">
          <div class="s25-hero-wrap" id="s25-hero" role="button" aria-label="Bohater">
            <div class="s25-shadow" id="s25-hero-shadow"></div>
            <div class="s25-ring" id="s25-hero-ring"></div>
            <div class="s25-rig mood-sunset" id="s25-hero-rig">
              <div class="s25-flash" id="s25-hero-flash"></div>
              <div class="s25-badge-fb hidden" id="s25-hero-fb">👧</div>
              <img class="s25-layer shown" id="s25-img-idle" alt="Bohater" draggable="false" />
            </div>
          </div>
          <div class="s25-pet-wrap" id="s25-pet" role="button" aria-label="Pomocnik">
            <div class="s25-shadow pet" id="s25-pet-shadow"></div>
            <div class="s25-ring pet" id="s25-pet-ring"></div>
            <div class="s25-rig mood-sunset" id="s25-pet-rig">
              <div class="s25-badge-fb pet hidden" id="s25-pet-fb">🐶</div>
              <img class="s25-layer shown" id="s25-pet-img" alt="Pomocnik" draggable="false" />
            </div>
          </div>
        </div>
      </div>
      <canvas class="s25-fx-cv" id="s25-fx-cv"></canvas>
    </div>`;

  const rootEl = host.querySelector('#s25-root');
  const bgEl = host.querySelector('#s25-bg');
  const stageEl = host.querySelector('#s25-stage');
  const heroWrap = host.querySelector('#s25-hero');
  const heroRig = host.querySelector('#s25-hero-rig');
  const heroShadow = host.querySelector('#s25-hero-shadow');
  const heroRing = host.querySelector('#s25-hero-ring');
  const heroFlash = host.querySelector('#s25-hero-flash');
  const heroFb = host.querySelector('#s25-hero-fb');
  const imgIdle = host.querySelector('#s25-img-idle');
  const petWrap = host.querySelector('#s25-pet');
  const petRig = host.querySelector('#s25-pet-rig');
  const petShadow = host.querySelector('#s25-pet-shadow');
  const petRing = host.querySelector('#s25-pet-ring');
  const petFb = host.querySelector('#s25-pet-fb');
  const petImg = host.querySelector('#s25-pet-img');
  const fxCanvas = host.querySelector('#s25-fx-cv');
  const fxCtx = fxCanvas?.getContext('2d') || null;

  const setShow = (el, on) => { if (!el) return; el.classList.toggle('shown', Boolean(on)); el.classList.toggle('hidden', !on); };
  const pulseRing = (ringEl) => { if (!ringEl) return; ringEl.classList.remove('go'); void ringEl.offsetWidth; ringEl.classList.add('go'); };

  async function syncActiveRoster(force = false) {
    if (destroyed) return;
    const pet = callbacks.getPetState?.();
    const { heroMeta, heroSkin, helperMeta, helperSkin } = getActiveHeroAndHelper(pet);
    const sig = `${heroMeta.id}:${heroSkin.id}|${helperMeta.id}:${helperSkin.id}`;
    if (!force && sig === rosterSignature) return;
    rosterSignature = sig;

    heroFb.textContent = heroSkin.ico || heroMeta.ico;
    petFb.textContent = helperSkin.ico || helperMeta.ico;

    const hSrc = heroSkin.img || STAGE_ASSETS.lenaBase;
    const hUrl = await getCleanSpriteUrl(hSrc);
    if (destroyed) return;
    if (hUrl) { heroImgActiveKey = hSrc; imgIdle.src = hUrl; setShow(heroFb, false); setShow(imgIdle, true); }
    else { setShow(imgIdle, false); setShow(heroFb, true); }

    const pSrc = helperSkin.img || STAGE_ASSETS.piorunBase;
    const pUrl = await getCleanSpriteUrl(pSrc);
    if (destroyed) return;
    if (pUrl) { petImgActiveKey = pSrc; petImg.src = pUrl; setShow(petFb, false); setShow(petImg, true); }
    else { setShow(petImg, false); setShow(petFb, true); }
  }

  const motes = Array.from({ length: 22 }, (_, i) => ({
    x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 2.5,
    vy: 0.015 + Math.random() * 0.022, vx: (Math.random() - 0.5) * 0.01,
    phase: i * 0.7, hue: i % 3 === 0 ? '#ffe866' : (i % 3 === 1 ? '#7ef3ff' : '#ffffff')
  }));
  const fxParts = [];

  const drawStar = (ctx, x, y, r, rot) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    for (let i = 0; i < 8; i += 1) { const rr = i % 2 === 0 ? r : r * 0.42; const a = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  };
  const drawHeart = (ctx, x, y, r, rot) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    ctx.moveTo(0, r * 0.42); ctx.bezierCurveTo(-r * 1.15, -r * 0.25, -r * 0.65, -r * 1.15, 0, -r * 0.42);
    ctx.bezierCurveTo(r * 0.65, -r * 1.15, r * 1.15, -r * 0.25, 0, r * 0.42); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(9,13,31,0.5)'; ctx.stroke(); ctx.restore();
  };
  const spawnBurst = (cx, cy, count, mode = 'star') => {
    const confettiCols = ['#ffe84d', '#ff64c8', '#5ce1ff', '#4ade80', '#c084fc', '#fb923c'];
    const heartCols = ['#ff6b9d', '#ff94c2', '#ffffff', '#ffd166'];
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.45;
      const spd = mode === 'heart' ? (0.04 + Math.random() * 0.08) : (0.1 + Math.random() * 0.18);
      fxParts.push({
        x: cx + (Math.random() - 0.5) * (mode === 'confetti' ? 0.24 : 0.06), y: cy + (Math.random() - 0.5) * 0.06,
        vx: mode === 'heart' ? (Math.random() - 0.5) * 0.09 : Math.cos(ang) * spd,
        vy: mode === 'heart' ? -(0.11 + Math.random() * 0.12) : (mode === 'confetti' ? -(0.16 + Math.random() * 0.22) : Math.sin(ang) * spd - 0.14),
        r: mode === 'heart' ? (7 + Math.random() * 5) : (5 + Math.random() * 5),
        rot: Math.random() * Math.PI * 2, vrot: mode === 'heart' ? (Math.random() - 0.5) * 2.2 : (Math.random() - 0.5) * 10,
        life: mode === 'heart' ? 1.3 : (mode === 'confetti' ? 1.6 : 0.85), maxLife: mode === 'confetti' ? 1.6 : 1.0, mode,
        color: mode === 'heart' ? heartCols[i % heartCols.length] : (mode === 'confetti' ? confettiCols[i % confettiCols.length] : (i % 3 === 0 ? '#ffe84d' : (i % 3 === 1 ? '#ff72d9' : '#7ef3ff')))
      });
    }
  };
  const spawnDomEmoji = (targetEl, emoji, offsetX = 0) => {
    if (!targetEl || !rootEl) return;
    const tr = targetEl.getBoundingClientRect(); const rr = rootEl.getBoundingClientRect(); if (!rr.width || !rr.height) return;
    const el = document.createElement('span'); el.className = 's25-pop-ico'; el.textContent = emoji;
    el.style.left = `${(tr.left + tr.width * 0.5 - rr.left) + offsetX}px`; el.style.top = `${Math.max(20, tr.top + tr.height * 0.16 - rr.top)}px`;
    rootEl.appendChild(el); window.setTimeout(() => el.remove(), 1100);
  };
  const triggerPetBounce = (big = false) => {
    pSx.v = big ? 1.18 : 1.12; pSy.v = big ? 0.84 : 0.89; pY.vel = big ? -340 : -240; pRot.vel = (Math.random() > 0.5 ? 1 : -1) * (big ? 190 : 120);
    if (big) { spawnDomEmoji(petWrap, '🐾', 0); spawnBurst(0.60, 0.65, 7, 'star'); }
  };
  const triggerHeroJoy = ({ durationMs = 2100, emoji = '💖', big = true, withRing = true } = {}) => {
    if (destroyed) return; window.clearTimeout(happyTimer); window.clearTimeout(comboTimer);
    hSx.v = big ? 1.13 : 1.06; hSy.v = big ? 0.86 : 0.93; hY.v = 9;
    window.setTimeout(() => {
      if (destroyed) return; activePose = 'happy'; hY.vel = big ? -410 : -210; hSx.v = big ? 0.91 : 0.96; hSy.v = big ? 1.12 : 1.05; hRot.vel = (Math.random() > 0.5 ? 1 : -1) * (big ? 120 : 60);
      if (big) { heroFlash.classList.add('on'); window.setTimeout(() => heroFlash.classList.remove('on'), 190); if (withRing) pulseRing(heroRing); spawnDomEmoji(heroWrap, emoji, (Math.random() - 0.5) * 34); spawnBurst(0.47, 0.44, 12, 'star'); }
    }, 55);
    if (big) comboTimer = window.setTimeout(() => { if (!destroyed) triggerPetBounce(false); }, 140);
    happyTimer = window.setTimeout(() => { if (!destroyed) { activePose = 'idle'; hRot.vel += 42; hSx.v = 1.03; hSy.v = 0.97; } }, durationMs);
  };
  const playPairTrick = (trickId = 'duo_wave') => {
    if (destroyed) return;
    const id = PAIR_TRICK_KEYS.has(trickId) ? trickId : 'duo_wave';
    const durations = { duo_wave: 1.55, pet_helper: 2.25, high_paw: 1.75, duo_dance: 2.4, super_pose: 2.1 };
    window.clearTimeout(happyTimer); window.clearTimeout(comboTimer); spinMode = null; activePose = 'happy';
    pairAnim = { id, t: 0, dur: durations[id] || 1.7, beatIdx: -1, peakDone: false, endDone: false };
    callbacks.onWakeByAction?.();
    if (id === 'duo_wave') { spawnDomEmoji(heroWrap, '👋', -10); spawnDomEmoji(petWrap, '✨', 6); spawnBurst(0.52, 0.45, 10, 'star'); }
    else if (id === 'pet_helper') spawnDomEmoji(petWrap, '🤍', -6);
    else if (id === 'high_paw') { hSx.v = 1.1; hSy.v = 0.9; pSx.v = 1.12; pSy.v = 0.88; }
    else if (id === 'duo_dance') { spawnDomEmoji(heroWrap, '✨', 0); spawnDomEmoji(petWrap, '⭐', 0); spawnBurst(0.5, 0.34, 18, 'confetti'); }
    else if (id === 'super_pose') { hSx.v = 1.14; hSy.v = 0.86; pSx.v = 1.16; pSy.v = 0.84; }
    happyTimer = window.setTimeout(() => { if (!destroyed) activePose = 'idle'; }, Math.round((durations[id] || 1.7) * 1000) + 120);
  };
  const triggerTrick = (id = 'spin') => {
    if (destroyed) return; if (PAIR_TRICK_KEYS.has(id)) { playPairTrick(id); return; }
    spinMode = ['spin', 'flip', 'dance', 'juggle'].includes(id) ? id : null; spinT = 0;
    triggerHeroJoy({ durationMs: 1800, emoji: id === 'wink_heart' ? '💖' : '⭐', big: true });
  };

  loadImageEl(STAGE_ASSETS.bgPortal).then((bgImg) => {
    if (destroyed) return;
    if (!bgImg) { callbacks.onFallbackTo3D?.(); return; }
    rawImageCache.set(STAGE_ASSETS.bgPortal, bgImg);
    bgEl.style.backgroundImage = `url("${STAGE_ASSETS.bgPortal}")`;
    syncActiveRoster(true);
  });

  heroWrap.addEventListener('pointerdown', (e) => { e.stopPropagation(); rubbing = true; callbacks.onWakeByAction?.(); callbacks.onPetTap?.(); callbacks.onPetPurr?.(); triggerHeroJoy({ durationMs: 2250, emoji: '💖', big: true }); });
  heroWrap.addEventListener('pointermove', (e) => { if (!rubbing) return; const now = performance.now(); if (now - lastRubFx < 140) return; lastRubFx = now; hRot.vel += (e.movementX || 6) * 5.5; hX.vel += (e.movementX || 0) * 1.2; spawnBurst(0.47, 0.38, 3, 'star'); });
  const stopRub = () => { rubbing = false; };
  window.addEventListener('pointerup', stopRub, { passive: true }); window.addEventListener('pointercancel', stopRub, { passive: true });
  petWrap.addEventListener('pointerdown', (e) => { e.stopPropagation(); callbacks.onWakeByAction?.(); callbacks.onPetTap?.(); callbacks.onPetPurr?.(); triggerPetBounce(true); });
  const onPointerMove = (e) => { const rr = rootEl.getBoundingClientRect(); if (!rr.width || !rr.height) return; pointerX = clamp(((e.clientX - rr.left) / rr.width - 0.5) * 2, -1, 1, 0); pointerY = clamp(((e.clientY - rr.top) / rr.height - 0.5) * 2, -1, 1, 0); };
  const onPointerLeave = () => { pointerX = 0; pointerY = 0; };
  rootEl.addEventListener('pointermove', onPointerMove, { passive: true }); rootEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

  const resizeFx = () => {
    if (!fxCanvas || !rootEl) return;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const w = Math.max(1, rootEl.clientWidth); const h = Math.max(1, rootEl.clientHeight);
    if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
      fxCanvas.width = Math.round(w * dpr); fxCanvas.height = Math.round(h * dpr);
      if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };
  resizeFx(); window.addEventListener('resize', resizeFx, { passive: true });

  let prev = performance.now();
  const tick = (now) => {
    if (destroyed) return; rafId = window.requestAnimationFrame(tick);
    if (document.hidden) { prev = now; return; }
    const dt = Math.min(0.04, Math.max(0, (now - prev) / 1000)); prev = now; clock += dt;

    smoothX += (pointerX - smoothX) * Math.min(1, dt * 7); smoothY += (pointerY - smoothY) * Math.min(1, dt * 7);
    bgEl.style.transform = `translate3d(${(-smoothX * 14).toFixed(1)}px, ${(-smoothY * 7).toFixed(1)}px, 0) scale(1.06)`;
    stageEl.style.transform = `translate3d(${(smoothX * 8).toFixed(1)}px, ${(smoothY * 3.5).toFixed(1)}px, 0)`;

    const petState = callbacks.getPetState?.();
    const moodKey = petState?.dayTimeTheme || 'sunset';
    if (moodKey !== lastMoodKey) { lastMoodKey = moodKey; bgEl.className = `s25-bg mood-${moodKey}`; heroRig.className = `s25-rig mood-${moodKey}`; petRig.className = `s25-rig mood-${moodKey}`; }

    let paHX = 0; let paHY = 0; let paHRot = 0; let paHSx = 0; let paHSy = 0;
    let paPX = 0; let paPY = 0; let paPRot = 0; let paPSx = 0; let paPSy = 0;
    if (pairAnim) {
      pairAnim.t += dt; const p = clamp(pairAnim.t / pairAnim.dur, 0, 1, 1);
      if (pairAnim.id === 'duo_wave') { paHX = Math.sin(p * Math.PI) * 10; paPX = -Math.sin(p * Math.PI) * 8; paHRot = Math.sin(p * Math.PI * 4) * 7.5; paHY = -Math.abs(Math.sin(p * Math.PI * 2)) * 16; paPRot = Math.sin(p * Math.PI * 6) * 12; paPY = -Math.abs(Math.sin(p * Math.PI * 3)) * 22; if (!pairAnim.peakDone && p >= 0.45) { pairAnim.peakDone = true; spawnBurst(0.54, 0.50, 9, 'star'); } }
      else if (pairAnim.id === 'pet_helper') {
        const approach = p < 0.18 ? (p / 0.18) : (p > 0.78 ? (1 - (p - 0.78) / 0.22) : 1);
        const ease = approach * approach * (3 - 2 * approach); paHX = ease * 28; paPX = -ease * 20;
        if (p >= 0.18 && p <= 0.78) { const sp = ((p - 0.18) / 0.60) * 3; const si = Math.floor(sp); const wave = Math.sin((sp - si) * Math.PI); paHRot = 10 + wave * 4.5; paHY = 10 + wave * 5; paHSx = 0.03; paHSy = -0.05; paPRot = -8 + Math.sin((sp - si) * Math.PI * 2) * 9; paPY = -wave * 10; paPSx = 0.08 * wave; paPSy = -0.08 * wave; if (si !== pairAnim.beatIdx && si < 3) { pairAnim.beatIdx = si; spawnBurst(0.56, 0.58, 6, 'heart'); spawnDomEmoji(petWrap, si === 1 ? '💖' : '🤍', (si - 1) * 14); } }
        else if (p > 0.78) { const fin = (p - 0.78) / 0.22; paHRot = ease * 9; paHY = -Math.sin(fin * Math.PI) * 18; paPY = -Math.sin(fin * Math.PI) * 28; if (!pairAnim.endDone) { pairAnim.endDone = true; pulseRing(petRing); spawnBurst(0.55, 0.52, 8, 'heart'); } }
        else { paHRot = ease * 10; paHY = ease * 10; paPRot = -ease * 8; }
      } else if (pairAnim.id === 'high_paw') {
        if (p < 0.20) { const q = p / 0.20; paHX = -q * 14; paPX = q * 12; paHY = q * 10; paPY = q * 8; paHSx = q * 0.08; paHSy = -q * 0.09; paPSx = q * 0.1; paPSy = -q * 0.1; }
        else if (p < 0.58) { const q = (p - 0.20) / 0.38; const arc = Math.sin(q * Math.PI); paHX = -14 + arc * 46; paPX = 12 - arc * 42; paHY = -arc * 40; paPY = -arc * 56; paHRot = arc * 12; paPRot = -arc * 18; if (!pairAnim.peakDone && q >= 0.45) { pairAnim.peakDone = true; heroFlash.classList.add('on'); window.setTimeout(() => heroFlash.classList.remove('on'), 210); pulseRing(heroRing); pulseRing(petRing); spawnBurst(0.54, 0.48, 16, 'star'); spawnDomEmoji(heroWrap, '🖐️', 22); spawnDomEmoji(petWrap, '🐾', -14); } }
      } else if (pairAnim.id === 'duo_dance') {
        const beat = p * 4; const bi = Math.floor(beat); const env = Math.sin(p * Math.PI);
        paHX = Math.sin(p * Math.PI * 4) * 20 * env; paPX = Math.sin(p * Math.PI * 4) * 18 * env; paHY = -Math.abs(Math.sin(p * Math.PI * 4)) * 24; paPY = -Math.abs(Math.sin(p * Math.PI * 4 + 0.55)) * 30; paHRot = Math.sin(p * Math.PI * 4) * 9.5; paPRot = Math.sin(p * Math.PI * 4 + 0.4) * 15;
        if (bi !== pairAnim.beatIdx && bi < 4) { pairAnim.beatIdx = bi; spawnBurst(0.5 + (bi % 2 === 0 ? 0.08 : -0.08), 0.36, 12, 'confetti'); }
      } else if (pairAnim.id === 'super_pose') {
        if (p < 0.18) { const q = p / 0.18; paHY = q * 14; paPY = q * 12; paHSx = q * 0.12; paHSy = -q * 0.12; paPSx = q * 0.14; paPSy = -q * 0.14; }
        else if (p < 0.62) { const q = (p - 0.18) / 0.44; const arc = Math.sin(q * Math.PI); paHX = -arc * 10; paPX = arc * 12; paHY = -arc * 56; paPY = -arc * 64; if (!pairAnim.peakDone && q >= 0.36) { pairAnim.peakDone = true; heroFlash.classList.add('on'); window.setTimeout(() => heroFlash.classList.remove('on'), 260); pulseRing(heroRing); pulseRing(petRing); spawnBurst(0.5, 0.4, 22, 'confetti'); spawnDomEmoji(heroWrap, '⭐', 0); } }
      }
      if (pairAnim.t >= pairAnim.dur) { pairAnim = null; hSx.v = 1.04; hSy.v = 0.96; pSx.v = 1.05; pSy.v = 0.95; }
    }

    hY.step(dt); hSx.step(dt); hSy.step(dt); hRot.step(dt); hX.step(dt);
    pY.step(dt); pSx.step(dt); pSy.step(dt); pRot.step(dt); pX.step(dt);

    const idleAmp = pairAnim ? 0.2 : 1.0; const breath = Math.sin(clock * 2.55);
    let extraRot = 0; let extraY = 0;
    if (spinMode) { spinT += dt; const p = Math.min(1, spinT / 0.72); extraRot = p * 360; extraY = -Math.sin(p * Math.PI) * 32; if (p >= 1) spinMode = null; }

    const totHX = hX.v + paHX; const totHY = hY.v + Math.sin(clock * 2.36) * 2 * idleAmp + extraY + paHY;
    const totHRot = hRot.v + Math.sin(clock * 1.18) * 1.4 * idleAmp + smoothX * 1.8 + extraRot + paHRot;
    heroRig.style.transform = `translate3d(${totHX.toFixed(1)}px, ${totHY.toFixed(1)}px, 0) rotate(${totHRot.toFixed(2)}deg) scale(${clamp(hSx.v + breath * 0.015 + paHSx, 0.72, 1.32, 1).toFixed(3)}, ${clamp(hSy.v - breath * 0.015 + paHSy, 0.72, 1.32, 1).toFixed(3)})`;
    heroShadow.style.transform = `translateX(calc(-50% + ${(totHX * 0.85).toFixed(1)}px)) scale(${(1 - clamp(-totHY / 75, 0, 0.48, 0) * 0.62).toFixed(3)})`;
    heroShadow.style.opacity = `${(1 - clamp(-totHY / 75, 0, 0.48, 0) * 0.72).toFixed(2)}`;

    const pBreath = Math.sin(clock * 2.9 + 1.1);
    const totPX = pX.v + paPX; const totPY = pY.v + Math.sin(clock * 2.7 + 0.8) * 3.4 * idleAmp + paPY;
    const totPRot = pRot.v + Math.sin(clock * 1.5 + 0.6) * 2.2 * idleAmp + paPRot;
    petRig.style.transform = `translate3d(${totPX.toFixed(1)}px, ${totPY.toFixed(1)}px, 0) rotate(${totPRot.toFixed(2)}deg) scale(${clamp(pSx.v + pBreath * 0.02 + paPSx, 0.7, 1.35, 1).toFixed(3)}, ${clamp(pSy.v - pBreath * 0.024 + paPSy, 0.7, 1.35, 1).toFixed(3)})`;
    petShadow.style.transform = `translateX(calc(-50% + ${(totPX * 0.85).toFixed(1)}px)) scale(${(1 - clamp(-totPY / 60, 0, 0.48, 0) * 0.6).toFixed(3)})`;
    petShadow.style.opacity = `${(1 - clamp(-totPY / 60, 0, 0.48, 0) * 0.7).toFixed(2)}`;

    if (!fxCtx || !fxCanvas) return;
    const w = rootEl.clientWidth || 1; const h = rootEl.clientHeight || 1; fxCtx.clearRect(0, 0, w, h);
    for (let i = 0; i < motes.length; i += 1) {
      const m = motes[i]; m.y -= m.vy * dt; m.x += Math.sin(now * 0.001 + m.phase) * 0.006 * dt + m.vx * dt;
      if (m.y < -0.04) { m.y = 1.04; m.x = Math.random(); }
      fxCtx.save(); fxCtx.globalAlpha = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(now * 0.0028 + m.phase));
      fxCtx.fillStyle = m.hue; fxCtx.beginPath(); fxCtx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2); fxCtx.fill(); fxCtx.restore();
    }
    for (let i = fxParts.length - 1; i >= 0; i -= 1) {
      const p = fxParts[i]; p.life -= dt; if (p.life <= 0) { fxParts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vrot * dt;
      if (p.mode === 'star') p.vy += 0.42 * dt; else if (p.mode === 'confetti') p.vy += 0.34 * dt; else if (p.mode === 'heart') p.x += Math.sin(now * 0.005 + i) * 0.03 * dt;
      fxCtx.save(); fxCtx.globalAlpha = clamp(p.life / p.maxLife, 0, 0.96, 0.9);
      if (p.mode === 'heart') { fxCtx.fillStyle = p.color; drawHeart(fxCtx, p.x * w, p.y * h, p.r, Math.sin(p.rot) * 0.25); }
      else if (p.mode === 'confetti') { fxCtx.translate(p.x * w, p.y * h); fxCtx.rotate(p.rot); fxCtx.fillStyle = p.color; fxCtx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9); }
      else { fxCtx.fillStyle = p.color; drawStar(fxCtx, p.x * w, p.y * h, p.r * (0.6 + 0.5 * (p.life / p.maxLife)), p.rot); }
      fxCtx.restore();
    }
  };
  rafId = window.requestAnimationFrame(tick);

  return {
    refreshRoster() { syncActiveRoster(false); },
    playPairTrick, triggerTrick,
    triggerSkinShowcase() { syncActiveRoster(false); triggerHeroJoy({ durationMs: 1850, emoji: '✨', big: true }); triggerPetBounce(true); },
    triggerCelebration(_kind = 'levelup', emoji = '🎉') { triggerHeroJoy({ durationMs: 2000, emoji, big: true }); spawnBurst(0.5, 0.42, 20, 'star'); },
    triggerBoxOpen(emoji = '🎁') { triggerHeroJoy({ durationMs: 1850, emoji, big: true }); spawnBurst(0.5, 0.45, 18, 'star'); },
    captureSnapshotDataUrl() {
      try {
        const w = 1280; const h = 720; const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d'); if (!ctx) return null;
        const bg = rawImageCache.get(STAGE_ASSETS.bgPortal);
        if (bg) { const bw0 = bg.naturalWidth || bg.width; const bh0 = bg.naturalHeight || bg.height; const s = Math.max(w / bw0, h / bh0); ctx.drawImage(bg, (w - bw0 * s) / 2, (h - bh0 * s) / 2, bw0 * s, bh0 * s); }
        const hImg = rawImageCache.get(heroImgActiveKey); if (hImg) ctx.drawImage(hImg, w * 0.25, h * 0.08, 540, 540);
        const pImg = rawImageCache.get(petImgActiveKey); if (pImg) ctx.drawImage(pImg, w * 0.56, h * 0.44, 250, 250);
        return cv.toDataURL('image/png');
      } catch { return null; }
    },
    destroy() {
      destroyed = true; window.cancelAnimationFrame(rafId); window.clearTimeout(happyTimer); window.clearTimeout(comboTimer);
      window.removeEventListener('resize', resizeFx); window.removeEventListener('pointerup', stopRub); window.removeEventListener('pointercancel', stopRub);
      rootEl?.removeEventListener('pointermove', onPointerMove); rootEl?.removeEventListener('pointerleave', onPointerLeave);
    }
  };
}
