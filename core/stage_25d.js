/**
 * Królestwo Leny v11.0 — Silnik 2.5D „Super-Premium Brawl Stars Stage”
 * Lena + Mruczek + Portal | Smart Edge Flood-Fill White-to-Alpha | Paralaksa 3D | 100% cisza
 */

import { clamp } from './storage.js';
import { pauseAllThreeViewports } from './three_engine.js';

export const STAGE_ASSETS = Object.freeze({
  bgPortal:    './assets/img/stage_portal.png',
  lenaIdle:    './assets/img/lena_idle.png',
  lenaHappy:   './assets/img/lena_happy.png',
  lenaVictory: './assets/img/lena_victory.png',
  mruczekIdle: './assets/img/mruczek_idle.png'
});

const spriteCache = new Map();
const rawImageCache = new Map();

/**
 * Ładuje obrazek i (tylko gdy nie ma własnej przezroczystości!) wycina zewnętrzne
 * białe tło metodą BFS flood-fill ze wszystkich 4 krawędzi + wygładza 1px obrys.
 */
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

function removeOuterWhiteBackground(img) {
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { url: img.src, canvas: null };

  ctx.drawImage(img, 0, 0, w, h);
  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    return { url: img.src, canvas: cv };
  }

  const d = imgData.data;
  // Sprawdź czy obrazek już ma przezroczyste rogi — jeśli tak, nie ruszamy go!
  const cornerPts = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
  let transparentCorners = 0;
  for (let i = 0; i < cornerPts.length; i += 1) {
    if (d[cornerPts[i] * 4 + 3] < 245) transparentCorners += 1;
  }
  if (transparentCorners >= 2) {
    return { url: img.src, canvas: cv };
  }

  const isBgWhite = (idx) => {
    const o = idx * 4;
    const a = d[o + 3];
    if (a < 20) return true;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return r >= 230 && g >= 230 && b >= 230 && (mx - mn) <= 28;
  };

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgWhite(idx)) {
      visited[idx] = 1;
      queue[tail] = idx;
      tail += 1;
    }
  };

  for (let x = 0; x < w; x += 1) { pushIfBg(x, 0); pushIfBg(x, h - 1); }
  for (let y = 0; y < h; y += 1) { pushIfBg(0, y); pushIfBg(w - 1, y); }

  while (head < tail) {
    const idx = queue[head];
    head += 1;
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x + 1 < w) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y + 1 < h) pushIfBg(x, y + 1);
  }

  // Delikatne wygładzenie 1px krawędzi (likwiduje białą otoczkę przy włosach)
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      const touchesBg = visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
      if (!touchesBg) continue;
      const o = idx * 4;
      const r = d[o];
      const g = d[o + 1];
      const b = d[o + 2];
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 205 && sat < 38) {
        const factor = clamp((245 - lum) / 40, 0.12, 1, 1);
        d[o + 3] = Math.round(d[o + 3] * factor);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  let outUrl = img.src;
  try {
    outUrl = cv.toDataURL('image/png');
  } catch {
    outUrl = img.src;
  }
  return { url: outUrl, canvas: cv };
}

export function getCleanSpriteUrl(src) {
  if (spriteCache.has(src)) return spriteCache.get(src);
  const p = loadImageEl(src).then((img) => {
    if (!img) return null;
    const cleaned = removeOuterWhiteBackground(img);
    rawImageCache.set(src, cleaned.canvas || img);
    return cleaned.url;
  });
  spriteCache.set(src, p);
  return p;
}

function ensureStage25DStyles() {
  if (document.getElementById('kl-s25-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-s25-styles';
  s.textContent = `
    .s25-root { position:absolute; inset:0; overflow:hidden; background:#091d5c; touch-action:none; user-select:none; -webkit-user-select:none; }
    .s25-bg { position:absolute; inset:-4%; background-size:cover; background-position:center 55%; background-repeat:no-repeat; will-change:transform,filter; transition:filter .35s ease; }
    .s25-bg.mood-day { filter:brightness(1.12) saturate(1.16) hue-rotate(-4deg); }
    .s25-bg.mood-sunset { filter:brightness(1.02) saturate(1.14) sepia(0.08); }
    .s25-bg.mood-night { filter:brightness(0.76) saturate(1.25) hue-rotate(8deg); }
    .s25-bg.mood-sleep { filter:brightness(0.46) saturate(0.85) hue-rotate(12deg); }
    .s25-vignette { position:absolute; inset:0; pointer-events:none; background:radial-gradient(ellipse 68% 72% at 50% 52%, rgba(0,0,0,0) 42%, rgba(5,12,42,0.48) 100%); }
    .s25-halo { position:absolute; left:50%; top:47%; width:min(54vh,440px); height:min(54vh,440px); transform:translate(-50%,-50%); border-radius:50%; pointer-events:none; background:radial-gradient(circle, rgba(160,240,255,0.46) 0%, rgba(255,228,110,0.22) 38%, rgba(255,255,255,0) 70%); animation:s25HaloPulse 3.6s ease-in-out infinite; mix-blend-mode:screen; }
    .s25-halo.sleep { opacity:0.25; }
    @keyframes s25HaloPulse { 0%,100% { transform:translate(-50%,-50%) scale(0.95); opacity:0.78; } 50% { transform:translate(-50%,-50%) scale(1.08); opacity:1; } }
    .s25-fx-cv { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:4; }
    .s25-stage { position:absolute; inset:0; display:flex; align-items:flex-end; justify-content:center; padding-bottom:clamp(54px, 11vh, 96px); z-index:3; pointer-events:none; will-change:transform; }
    .s25-actors { position:relative; display:flex; align-items:flex-end; justify-content:center; height:min(68vh, 420px); }
    .s25-hero-wrap { position:relative; height:100%; aspect-ratio:1/1; display:flex; align-items:flex-end; justify-content:center; pointer-events:auto; cursor:pointer; z-index:3; -webkit-tap-highlight-color:transparent; }
    .s25-shadow { position:absolute; bottom:4%; left:50%; transform:translateX(-50%); width:56%; height:12%; border-radius:50%; background:radial-gradient(ellipse, rgba(6,10,32,0.58) 0%, rgba(6,10,32,0.18) 55%, rgba(6,10,32,0) 78%); pointer-events:none; transition:transform .22s ease, opacity .22s ease; }
    .s25-shadow.pet { width:62%; height:14%; bottom:2%; }
    .s25-img { position:relative; max-height:100%; max-width:100%; object-fit:contain; object-position:center bottom; pointer-events:none; transform-origin:50% 94%; filter:drop-shadow(0 0 1px rgba(255,255,255,0.22)); will-change:transform; }
    .s25-hero-wrap.idle .s25-img { animation:s25Breathe 2.9s ease-in-out infinite; }
    .s25-hero-wrap.happy .s25-img { animation:s25Bounce .52s cubic-bezier(.18,1.45,.35,1); }
    .s25-hero-wrap.trick-spin .s25-img { animation:s25Spin .72s cubic-bezier(.25,.9,.3,1); }
    .s25-hero-wrap.trick-flip .s25-img { animation:s25Flip .78s cubic-bezier(.2,1.25,.35,1); }
    .s25-hero-wrap.trick-dance .s25-img { animation:s25Dance .9s ease-in-out; }
    .s25-hero-wrap.trick-wink_heart .s25-img { animation:s25Bounce .58s cubic-bezier(.18,1.45,.35,1); }
    .s25-hero-wrap.trick-juggle .s25-img { animation:s25Dance .95s ease-in-out; }
    .s25-hero-wrap.sleeping .s25-img { animation:s25SleepBreathe 3.8s ease-in-out infinite; filter:brightness(0.84) saturate(0.9); }
    .s25-pet-wrap { position:relative; height:42%; aspect-ratio:1/1; margin-left:-14%; margin-bottom:2%; display:flex; align-items:flex-end; justify-content:center; pointer-events:auto; cursor:pointer; z-index:4; -webkit-tap-highlight-color:transparent; }
    .s25-pet-wrap .s25-img { animation:s25PetBob 2.4s ease-in-out infinite; }
    .s25-pet-wrap.happy .s25-img { animation:s25Bounce .48s cubic-bezier(.18,1.5,.35,1); }
    .s25-pop-ico { position:absolute; font-size:clamp(1.4rem,3.4vw,2rem); pointer-events:none; z-index:7; animation:s25FloatUp 1.05s cubic-bezier(.15,.85,.35,1) forwards; filter:drop-shadow(0 3px 0 rgba(9,13,31,.45)); }
    @keyframes s25Breathe { 0%,100% { transform:scale(1,1) translateY(0); } 50% { transform:scale(1.018,0.985) translateY(2px); } }
    @keyframes s25SleepBreathe { 0%,100% { transform:scale(1,1) rotate(-2deg); } 50% { transform:scale(1.025,0.97) rotate(-2deg) translateY(3px); } }
    @keyframes s25PetBob { 0%,100% { transform:translateY(0) scale(1,1); } 50% { transform:translateY(-6px) scale(0.98,1.03); } }
    @keyframes s25Bounce { 0% { transform:scale(1.09,0.88) translateY(4px); } 35% { transform:scale(0.94,1.08) translateY(-22px); } 68% { transform:scale(1.04,0.95) translateY(0); } 100% { transform:scale(1,1) translateY(0); } }
    @keyframes s25Spin { 0% { transform:scale(1) rotate(0deg); } 45% { transform:scale(0.94) translateY(-26px) rotate(185deg); } 100% { transform:scale(1) translateY(0) rotate(360deg); } }
    @keyframes s25Flip { 0% { transform:translateY(0) scale(1,1) rotate(0deg); } 30% { transform:translateY(-44px) scale(0.96,1.04) rotate(180deg); } 70% { transform:translateY(-14px) scale(1.05,0.95) rotate(360deg); } 100% { transform:translateY(0) scale(1,1) rotate(360deg); } }
    @keyframes s25Dance { 0%,100% { transform:translateX(0) rotate(0deg); } 20% { transform:translateX(-12px) rotate(-7deg) translateY(-8px); } 45% { transform:translateX(12px) rotate(7deg) translateY(-10px); } 70% { transform:translateX(-8px) rotate(-5deg) translateY(-6px); } }
    @keyframes s25FloatUp { 0% { opacity:0; transform:translate(-50%, 0) scale(0.5); } 20% { opacity:1; transform:translate(-50%, -18px) scale(1.15); } 100% { opacity:0; transform:translate(-50%, -88px) scale(0.9); } }
    @media (max-height: 430px) { .s25-stage { padding-bottom:46px; } .s25-actors { height:min(76vh, 330px); } }
  `;
  document.head.appendChild(s);
}

export function mountStage25D(host, callbacks = {}) {
  if (!host) return null;
  ensureStage25DStyles();
  try { pauseAllThreeViewports(); } catch { /* ignore */ }

  let destroyed = false;
  let rafId = 0;
  let happyTimer = 0;
  let petHappyTimer = 0;
  let trickTimer = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let soapCount = 0;
  let activePose = 'idle';
  let idleSrc = STAGE_ASSETS.lenaIdle;
  let happySrc = STAGE_ASSETS.lenaHappy;
  let petSrc = STAGE_ASSETS.mruczekIdle;
  let lastMoodKey = '';

  host.innerHTML = `
    <div class="s25-root" id="s25-root">
      <div class="s25-bg mood-sunset" id="s25-bg"></div>
      <div class="s25-halo" id="s25-halo"></div>
      <div class="s25-vignette"></div>
      <div class="s25-stage" id="s25-stage">
        <div class="s25-actors">
          <div class="s25-hero-wrap idle" id="s25-hero" role="button" aria-label="Lena">
            <div class="s25-shadow" id="s25-hero-shadow"></div>
            <img class="s25-img" id="s25-hero-img" alt="Lena" draggable="false" />
          </div>
          <div class="s25-pet-wrap" id="s25-pet" role="button" aria-label="Mruczek">
            <div class="s25-shadow pet"></div>
            <img class="s25-img" id="s25-pet-img" alt="Mruczek" draggable="false" />
          </div>
        </div>
      </div>
      <canvas class="s25-fx-cv" id="s25-fx-cv"></canvas>
    </div>`;

  const rootEl = host.querySelector('#s25-root');
  const bgEl = host.querySelector('#s25-bg');
  const haloEl = host.querySelector('#s25-halo');
  const stageEl = host.querySelector('#s25-stage');
  const heroWrap = host.querySelector('#s25-hero');
  const heroImg = host.querySelector('#s25-hero-img');
  const petWrap = host.querySelector('#s25-pet');
  const petImg = host.querySelector('#s25-pet-img');
  const fxCanvas = host.querySelector('#s25-fx-cv');
  const fxCtx = fxCanvas?.getContext('2d') || null;

  // Lekkie pływające iskry / bańki / deszcz / Zzz na osobnym Canvas 2D
  const motes = Array.from({ length: 22 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.8 + Math.random() * 3.2,
    vy: 0.015 + Math.random() * 0.025,
    vx: (Math.random() - 0.5) * 0.012,
    phase: i * 0.7,
    hue: i % 3 === 0 ? '#ffe866' : (i % 3 === 1 ? '#7ef3ff' : '#ffffff')
  }));
  const fxParts = [];

  const spawnBurst = (cxPct, cyPct, count, mode = 'spark') => {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = mode === 'rain' ? 0 : (0.08 + Math.random() * 0.14);
      fxParts.push({
        x: cxPct + (Math.random() - 0.5) * 0.08,
        y: cyPct + (Math.random() - 0.5) * 0.08,
        vx: mode === 'rain' ? (Math.random() - 0.5) * 0.02 : Math.cos(ang) * spd,
        vy: mode === 'rain' ? (0.45 + Math.random() * 0.25) : (mode === 'bubble' ? -(0.06 + Math.random() * 0.09) : Math.sin(ang) * spd - 0.08),
        r: mode === 'bubble' ? (7 + Math.random() * 9) : (mode === 'rain' ? 3 : 3 + Math.random() * 4),
        life: mode === 'rain' ? 1.0 : (mode === 'bubble' ? 2.4 : 0.75 + Math.random() * 0.35),
        maxLife: mode === 'bubble' ? 2.4 : 1.0,
        mode,
        color: mode === 'bubble' ? '#a5f3fc' : (mode === 'rain' ? '#60a5fa' : (i % 2 === 0 ? '#ffe84d' : '#ff7de6'))
      });
    }
  };

  const spawnDomEmoji = (targetEl, emoji, offsetX = 0) => {
    if (!targetEl || !rootEl) return;
    const tr = targetEl.getBoundingClientRect();
    const rr = rootEl.getBoundingClientRect();
    if (!rr.width || !rr.height) return;
    const el = document.createElement('span');
    el.className = 's25-pop-ico';
    el.textContent = emoji;
    el.style.left = `${((tr.left + tr.width * 0.5 - rr.left) + offsetX)}px`;
    el.style.top = `${Math.max(18, tr.top + tr.height * 0.2 - rr.top)}px`;
    rootEl.appendChild(el);
    window.setTimeout(() => el.remove(), 1100);
  };

  const triggerHeroHappy = (durationMs = 1550, emoji = '💖') => {
    if (destroyed) return;
    window.clearTimeout(happyTimer);
    activePose = 'happy';
    heroImg.src = happySrc;
    heroWrap.classList.remove('idle', 'happy');
    void heroWrap.offsetWidth;
    heroWrap.classList.add('happy');
    spawnDomEmoji(heroWrap, emoji, (Math.random() - 0.5) * 32);
    spawnBurst(0.47, 0.45, 10, 'spark');
    happyTimer = window.setTimeout(() => {
      if (destroyed) return;
      activePose = 'idle';
      const petState = callbacks.getPetState?.();
      heroImg.src = idleSrc;
      heroWrap.classList.remove('happy');
      heroWrap.classList.add(petState?.isSleeping ? 'sleeping' : 'idle');
    }, durationMs);
  };

  const triggerPetHappy = () => {
    if (destroyed) return;
    window.clearTimeout(petHappyTimer);
    petWrap.classList.remove('happy');
    void petWrap.offsetWidth;
    petWrap.classList.add('happy');
    spawnDomEmoji(petWrap, '🐾', 0);
    spawnBurst(0.61, 0.66, 6, 'spark');
    petHappyTimer = window.setTimeout(() => petWrap.classList.remove('happy'), 520);
  };

  const triggerTrick = (id = 'spin') => {
    if (destroyed) return;
    window.clearTimeout(trickTimer);
    window.clearTimeout(happyTimer);
    heroImg.src = (id === 'wink_heart' || id === 'dance') ? happySrc : idleSrc;
    heroWrap.classList.remove('idle', 'happy', 'trick-spin', 'trick-flip', 'trick-dance', 'trick-wink_heart', 'trick-juggle');
    void heroWrap.offsetWidth;
    heroWrap.classList.add(`trick-${id}`);
    spawnDomEmoji(heroWrap, id === 'wink_heart' ? '💖' : (id === 'dance' ? '✨' : '⭐'), 0);
    spawnBurst(0.48, 0.48, 12, 'spark');
    trickTimer = window.setTimeout(() => {
      if (destroyed) return;
      heroImg.src = idleSrc;
      heroWrap.classList.remove('trick-spin', 'trick-flip', 'trick-dance', 'trick-wink_heart', 'trick-juggle');
      heroWrap.classList.add('idle');
    }, 980);
  };

  // Ładowanie wszystkich obrazków z bezpiecznym fallbackiem
  Promise.all([
    loadImageEl(STAGE_ASSETS.bgPortal),
    getCleanSpriteUrl(STAGE_ASSETS.lenaIdle),
    getCleanSpriteUrl(STAGE_ASSETS.lenaHappy),
    getCleanSpriteUrl(STAGE_ASSETS.mruczekIdle)
  ]).then(([bgImg, cIdle, cHappy, cPet]) => {
    if (destroyed) return;
    if (!cIdle || !bgImg) {
      callbacks.onFallbackTo3D?.();
      return;
    }
    rawImageCache.set(STAGE_ASSETS.bgPortal, bgImg);
    bgEl.style.backgroundImage = `url("${STAGE_ASSETS.bgPortal}")`;
    idleSrc = cIdle;
    happySrc = cHappy || cIdle;
    petSrc = cPet || '';
    heroImg.src = activePose === 'happy' ? happySrc : idleSrc;
    if (petSrc) {
      petImg.src = petSrc;
      petWrap.style.display = 'flex';
    } else {
      petWrap.style.display = 'none';
    }
  });

  // Interakcje dotyku
  heroWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onWakeByAction?.();
    callbacks.onPetTap?.();
    callbacks.onPetPurr?.();
    triggerHeroHappy(1550, '💖');
  });
  petWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onWakeByAction?.();
    callbacks.onPetTap?.();
    callbacks.onPetPurr?.();
    triggerPetHappy();
  });

  // Paralaksa 3D przy ruchu palcem/myszą
  const onPointerMove = (e) => {
    const rr = rootEl.getBoundingClientRect();
    if (!rr.width || !rr.height) return;
    pointerX = clamp(((e.clientX - rr.left) / rr.width - 0.5) * 2, -1, 1, 0);
    pointerY = clamp(((e.clientY - rr.top) / rr.height - 0.5) * 2, -1, 1, 0);
  };
  const onPointerLeave = () => { pointerX = 0; pointerY = 0; };
  rootEl.addEventListener('pointermove', onPointerMove, { passive: true });
  rootEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

  const resizeFx = () => {
    if (!fxCanvas || !rootEl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, rootEl.clientWidth);
    const h = Math.max(1, rootEl.clientHeight);
    if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
      fxCanvas.width = Math.round(w * dpr);
      fxCanvas.height = Math.round(h * dpr);
      if (fxCtx) fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };
  resizeFx();
  window.addEventListener('resize', resizeFx, { passive: true });

  let prev = performance.now();
  let zzzTimer = 0;
  const tick = (now) => {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);
    if (document.hidden) { prev = now; return; }
    const dt = Math.min(0.04, Math.max(0, (now - prev) / 1000));
    prev = now;

    // Płynna paralaksa tła vs postaci
    smoothX += (pointerX - smoothX) * Math.min(1, dt * 7);
    smoothY += (pointerY - smoothY) * Math.min(1, dt * 7);
    bgEl.style.transform = `translate3d(${(-smoothX * 14).toFixed(1)}px, ${(-smoothY * 8).toFixed(1)}px, 0) scale(1.06)`;
    stageEl.style.transform = `translate3d(${(smoothX * 9).toFixed(1)}px, ${(smoothY * 4).toFixed(1)}px, 0)`;

    const petState = callbacks.getPetState?.();
    const sleeping = Boolean(petState?.isSleeping);
    const dayTheme = petState?.dayTimeTheme || 'sunset';
    const moodKey = sleeping ? 'sleep' : dayTheme;
    if (moodKey !== lastMoodKey) {
      lastMoodKey = moodKey;
      bgEl.className = `s25-bg mood-${moodKey}`;
      haloEl.classList.toggle('sleep', sleeping);
      if (sleeping && activePose !== 'happy') {
        heroWrap.classList.remove('idle');
        heroWrap.classList.add('sleeping');
      } else if (!sleeping && activePose === 'idle') {
        heroWrap.classList.remove('sleeping');
        heroWrap.classList.add('idle');
      }
    }

    if (sleeping) {
      zzzTimer += dt;
      if (zzzTimer > 1.7) { zzzTimer = 0; spawnDomEmoji(heroWrap, '💤', 18); }
    }

    if (!fxCtx || !fxCanvas) return;
    const w = rootEl.clientWidth || 1;
    const h = rootEl.clientHeight || 1;
    fxCtx.clearRect(0, 0, w, h);

    // Pływające iskry areny
    for (let i = 0; i < motes.length; i += 1) {
      const m = motes[i];
      m.y -= m.vy * dt;
      m.x += Math.sin(now * 0.001 + m.phase) * 0.006 * dt + m.vx * dt;
      if (m.y < -0.04) { m.y = 1.04; m.x = Math.random(); }
      const alpha = sleeping ? 0.22 : (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.0028 + m.phase)));
      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.fillStyle = m.hue;
      fxCtx.beginPath();
      fxCtx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    }

    // Aktywne cząsteczki (iskierki, bańki mydlane, deszcz prysznica)
    for (let i = fxParts.length - 1; i >= 0; i -= 1) {
      const p = fxParts[i];
      p.life -= dt;
      if (p.life <= 0) { fxParts.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.mode === 'spark') p.vy += 0.32 * dt;
      fxCtx.save();
      fxCtx.globalAlpha = clamp(p.life / p.maxLife, 0, 0.92, 0.9);
      if (p.mode === 'bubble') {
        fxCtx.strokeStyle = '#ffffff';
        fxCtx.fillStyle = 'rgba(125,211,252,0.34)';
        fxCtx.lineWidth = 2;
        fxCtx.beginPath();
        fxCtx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.stroke();
      } else if (p.mode === 'rain') {
        fxCtx.strokeStyle = '#93c5fd';
        fxCtx.lineWidth = 2.6;
        fxCtx.beginPath();
        fxCtx.moveTo(p.x * w, p.y * h);
        fxCtx.lineTo(p.x * w, p.y * h + 16);
        fxCtx.stroke();
      } else {
        fxCtx.fillStyle = p.color;
        fxCtx.beginPath();
        fxCtx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        fxCtx.fill();
      }
      fxCtx.restore();
    }
  };
  rafId = window.requestAnimationFrame(tick);

  return {
    triggerTrick,
    triggerSkinShowcase() { triggerHeroHappy(1600, '✨'); triggerPetHappy(); },
    triggerCelebration(_kind = 'levelup', emoji = '🎉') { triggerHeroHappy(1700, emoji); spawnBurst(0.5, 0.42, 18, 'spark'); },
    triggerPlantBloom() { triggerHeroHappy(1600, '🌸'); spawnBurst(0.5, 0.45, 16, 'spark'); },
    triggerBoxOpen(emoji = '🧁') { triggerHeroHappy(1600, emoji); spawnBurst(0.5, 0.45, 18, 'spark'); },
    feedAnimated(_foodId, emoji = '🍎') {
      callbacks.onWakeByAction?.();
      triggerHeroHappy(1400, emoji);
      triggerPetHappy();
    },
    addSoapQuick() {
      callbacks.onWakeByAction?.();
      soapCount += 1;
      spawnBurst(0.48, 0.52, 8, 'bubble');
      spawnDomEmoji(heroWrap, '🫧', (Math.random() - 0.5) * 44);
      callbacks.onSoapAdd?.();
    },
    startShower() {
      callbacks.onWakeByAction?.();
      for (let i = 0; i < 4; i += 1) {
        window.setTimeout(() => { if (!destroyed) spawnBurst(0.47, 0.14, 9, 'rain'); }, i * 160);
      }
      window.setTimeout(() => {
        if (destroyed) return;
        soapCount = 0;
        triggerHeroHappy(1450, '✨');
        callbacks.onBathClean?.();
      }, 620);
    },
    captureSnapshotDataUrl() {
      try {
        const w = 960; const h = 540;
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        if (!ctx) return null;
        const bg = rawImageCache.get(STAGE_ASSETS.bgPortal);
        if (bg) {
          const s = Math.max(w / (bg.naturalWidth || bg.width), h / (bg.naturalHeight || bg.height));
          const bw = (bg.naturalWidth || bg.width) * s;
          const bh = (bg.naturalHeight || bg.height) * s;
          ctx.drawImage(bg, (w - bw) / 2, (h - bh) / 2, bw, bh);
        } else {
          ctx.fillStyle = '#0d47d9'; ctx.fillRect(0, 0, w, h);
        }
        const heroKey = activePose === 'happy' ? STAGE_ASSETS.lenaHappy : STAGE_ASSETS.lenaIdle;
        const hImg = rawImageCache.get(heroKey) || rawImageCache.get(STAGE_ASSETS.lenaIdle);
        const pImg = rawImageCache.get(STAGE_ASSETS.mruczekIdle);
        if (hImg) ctx.drawImage(hImg, w * 0.25, h * 0.08, 410, 410);
        if (pImg) ctx.drawImage(pImg, w * 0.56, h * 0.45, 190, 190);
        return cv.toDataURL('image/png');
      } catch {
        return null;
      }
    },
    destroy() {
      destroyed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(happyTimer);
      window.clearTimeout(petHappyTimer);
      window.clearTimeout(trickTimer);
      window.removeEventListener('resize', resizeFx);
      rootEl?.removeEventListener('pointermove', onPointerMove);
      rootEl?.removeEventListener('pointerleave', onPointerLeave);
    }
  };
}
