/**
 * Królestwo Leny MAX — Silnik Sceny „True Pou” (3 Warianty, Sztuczki, Ogródek, Mebelki, Głaskanie, Pogoda)
 * Krok 13.3a (v7.2) | Współpracuje z core/world_fx.js
 */

import { clamp, getActiveProfile, loadParentConfig } from './storage.js';
import { getNeedThoughtIcon } from './needs.js';
import { computePalette, drawStar, drawCircle } from './optics.js';
import {
  computeTrickPose,
  drawJuggleStars,
  drawCompanionGlasses,
  drawGardenPlant,
  drawRoomDecorItem,
  drawWeatherEffects,
  drawShootingStar
} from './world_fx.js';

const FUR_PALETTES = Object.freeze({
  cream:    { main: '#fff1d6', light: '#fffaf0', dark: '#d6b68a', ear: '#f4a8b8' },
  ginger:   { main: '#f3a45b', light: '#ffd4a3', dark: '#bd6b2d', ear: '#f6b3a4' },
  lavender: { main: '#d8c2ff', light: '#f1e7ff', dark: '#977bc8', ear: '#f5a9cc' },
  sky:      { main: '#a8dcff', light: '#dcf2ff', dark: '#619bc9', ear: '#ffb7d0' },
  mint:     { main: '#9ee8cd', light: '#d6faec', dark: '#54ab8e', ear: '#f8b5c8' },
  gold:     { main: '#ffd974', light: '#fff3c4', dark: '#c98e27', ear: '#ffafc3' }
});

const ROOM_WALLS = Object.freeze({
  lavender: { w1: '#594a86', w2: '#3f3564', tile: 'rgba(255,255,255,0.08)', floor: '#6d5044', trim: '#c7b3f5' },
  sakura:   { w1: '#a65d7b', w2: '#78405a', tile: 'rgba(255,235,244,0.12)', floor: '#7d5248', trim: '#ffb8d1' },
  sky:      { w1: '#4482b8', w2: '#2e5d8c', tile: 'rgba(225,245,255,0.12)', floor: '#695144', trim: '#a9dcff' },
  mint:     { w1: '#3b8b78', w2: '#266156', tile: 'rgba(225,255,245,0.11)', floor: '#6e5645', trim: '#9ef0d6' },
  royal:    { w1: '#3a3468', w2: '#231f47', tile: 'rgba(255,222,128,0.10)', floor: '#5b3f36', trim: '#f5ca64' }
});

const SKY_THEMES = Object.freeze({
  sunset: { top: '#241a4a', mid: '#8b4367', low: '#f49964', hor: '#ffd58f', sea1: '#2e3369', sea2: '#1a244e', m1: '#493368' },
  day:    { top: '#2f82d8', mid: '#6bb8f5', low: '#b8e3ff', hor: '#e9f7ff', sea1: '#2b7db8', sea2: '#1b588f', m1: '#5c8cb8' },
  night:  { top: '#080c24', mid: '#131d47', low: '#1e3063', hor: '#2b4378', sea1: '#0e193d', sea2: '#070d24', m1: '#18244f' }
});

const DIRT_OFFSETS = Object.freeze([[-14, 10, 7.5], [16, 4, 6.5], [-17, -20, 6], [14, -18, 5.5]]);

function computeLayout(W, H, isPatchMode = false) {
  const baseS = clamp(Math.min(W * 0.0053, H * 0.00375), 1.0, 2.5, 1.6);
  const S = isPatchMode ? Math.min(2.65, baseS * 1.08) : baseS;
  const cx = W * 0.5;
  const floorY = H * 0.725;
  const bodyY = floorY - 31 * S;
  const mouthY = bodyY - 19 * S;
  return { W, H, S, cx, floorY, bodyY, mouthY };
}

function getPoopPositions(L, count) {
  const out = [];
  if (count >= 1) out.push({ x: L.cx - Math.min(64, L.W * 0.16), y: L.floorY + 11 });
  if (count >= 2) out.push({ x: L.cx + Math.min(66, L.W * 0.16), y: L.floorY + 13 });
  if (count >= 3) out.push({ x: L.cx - Math.min(92, L.W * 0.23), y: L.floorY + 18 });
  return out;
}

function getPlantPos(L) {
  return { x: L.cx + Math.min(118, L.W * 0.27), y: L.floorY + 2 };
}

function drawWindowSky(ctx, x, y, w, h, themeKey, t) {
  const th = SKY_THEMES[themeKey] || SKY_THEMES.sunset;
  ctx.save();
  try {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, th.top); g.addColorStop(0.55, th.mid); g.addColorStop(1, th.hor);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (themeKey === 'night') {
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.30, Math.min(w, h) * 0.14, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(x + w * 0.70, y + h * (themeKey === 'day' ? 0.28 : 0.65), Math.min(w, h) * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      const cx = x + ((t * 10) % (w + 40)) - 20;
      ctx.beginPath(); ctx.arc(cx, y + h * 0.32, 14, 0, Math.PI * 2); ctx.arc(cx + 16, y + h * 0.30, 17, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
  ctx.save();
  try {
    ctx.strokeStyle = 'rgba(255,248,232,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
  } finally { ctx.restore(); }
}

function drawRoomBase(ctx, L, roomTheme, tileH = 0, isPatch = false) {
  const rw = ROOM_WALLS[roomTheme] || ROOM_WALLS.lavender;
  const g = ctx.createLinearGradient(0, 0, 0, L.floorY);
  g.addColorStop(0, isPatch ? '#1a2442' : rw.w1); g.addColorStop(1, isPatch ? '#111830' : rw.w2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
  ctx.save();
  try {
    if (!isPatch) {
      ctx.strokeStyle = rw.tile; ctx.lineWidth = 1.5;
      if (tileH > 0) {
        for (let y = 0; y < L.floorY; y += tileH) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(L.W, y); ctx.stroke(); }
        for (let x = 0; x < L.W; x += tileH * 1.35) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, L.floorY); ctx.stroke(); }
      } else {
        for (let x = 22; x < L.W; x += 46) { ctx.fillStyle = rw.tile; ctx.fillRect(x, 0, 12, L.floorY); }
      }
    }
    ctx.fillStyle = isPatch ? '#322926' : rw.floor; ctx.fillRect(0, L.floorY - 8, L.W, L.H - L.floorY + 8);
    ctx.fillStyle = isPatch ? '#f5cf6b' : rw.trim; ctx.fillRect(0, L.floorY - 12, L.W, isPatch ? 8 : 7);
  } finally { ctx.restore(); }
}

function drawKitchenBg(ctx, L, pet, t, isPatch) {
  drawRoomBase(ctx, L, pet.roomTheme, 42, isPatch);
  const winW = clamp(L.W * 0.28, 92, 190, 135); const winH = clamp(L.H * 0.22, 84, 145, 114);
  drawWindowSky(ctx, clamp(L.W * 0.08, 16, 80, 28), L.H * 0.19, winW, winH, pet.dayTimeTheme || 'sunset', t);
  const counterY = L.floorY - 12;
  const cg = ctx.createLinearGradient(0, counterY, 0, L.H);
  cg.addColorStop(0, isPatch ? '#8f5d34' : '#c8915c'); cg.addColorStop(0.18, isPatch ? '#6e4526' : '#a66f42'); cg.addColorStop(1, '#472b19');
  ctx.fillStyle = cg; ctx.fillRect(0, counterY, L.W, L.H - counterY);
  ctx.fillStyle = isPatch ? 'rgba(255,220,125,0.45)' : 'rgba(255,235,205,0.28)'; ctx.fillRect(0, counterY, L.W, 6);
  ctx.fillStyle = 'rgba(255,252,245,0.95)';
  ctx.beginPath(); ctx.ellipse(L.cx, L.floorY + 4, 52 * L.S * 0.65, 11 * L.S * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = isPatch ? '#1d2233' : '#d7ccb8'; ctx.lineWidth = isPatch ? 3 : 2; ctx.stroke();
}

function drawSponge(ctx, x, y, sc = 1, isPatch = false) {
  ctx.save();
  try {
    ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(2, 16, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe052'; ctx.strokeStyle = isPatch ? '#181e2e' : '#e0aa22'; ctx.lineWidth = isPatch ? 3.5 : 2.5;
    ctx.beginPath(); ctx.roundRect(-26, -16, 52, 30, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8b92e';
    [[-14, -4, 3.2], [2, -8, 2.6], [14, 2, 3.5], [-2, 6, 3], [-16, 7, 2.2]].forEach(([px, py, pr]) => { ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill(); });
  } finally { ctx.restore(); }
}

function drawBathBg(ctx, L, pet, t, spongePos, showerRect, isPatch) {
  drawRoomBase(ctx, L, pet.roomTheme, 34, isPatch);
  const winW = clamp(L.W * 0.22, 74, 150, 100);
  drawWindowSky(ctx, clamp(L.W * 0.07, 14, 64, 24), L.H * 0.20, winW, winW * 0.85, pet.dayTimeTheme || 'sunset', t);
  ctx.save();
  try {
    const sx = showerRect.x; const sy = showerRect.y;
    ctx.strokeStyle = '#cfd8e8'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, sy - 14); ctx.stroke();
    ctx.fillStyle = '#dce6f5'; ctx.beginPath(); ctx.moveTo(sx - 34, sy + 8); ctx.quadraticCurveTo(sx, sy - 22, sx + 34, sy + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7bb9eb'; ctx.fillRect(sx - 28, sy + 8, 56, 6);
    ctx.fillStyle = '#ff9ebe'; ctx.beginPath(); ctx.ellipse(L.cx, L.floorY + 26, clamp(L.W * 0.34, 110, 220, 150), 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5f9ff'; ctx.beginPath(); ctx.roundRect(L.cx - 88 * L.S * 0.62, L.floorY - 22, 176 * L.S * 0.62, 44, [12, 12, 34, 34]); ctx.fill();
    ctx.strokeStyle = isPatch ? '#20283d' : '#c9d7ec'; ctx.lineWidth = isPatch ? 4.5 : 4; ctx.stroke();
    drawSponge(ctx, spongePos.x, spongePos.y, (spongePos.dragging ? 1.15 : 1) * (isPatch ? 1.15 : 1), isPatch);
  } finally { ctx.restore(); }
}

function drawSleepBg(ctx, L, pet, t, lampPos, isPatch) {
  drawRoomBase(ctx, L, pet.roomTheme, 0, isPatch);
  const winW = clamp(L.W * 0.28, 92, 185, 130); const winH = clamp(L.H * 0.22, 86, 145, 115);
  drawWindowSky(ctx, clamp(L.W * 0.08, 16, 80, 28), L.H * 0.20, winW, winH, pet.isSleeping ? 'night' : (pet.dayTimeTheme || 'sunset'), t);
  const bw = Math.min(L.W * 0.84, 155 * L.S * 0.92);
  ctx.save();
  try {
    ctx.fillStyle = '#734d39'; ctx.beginPath(); ctx.roundRect(L.cx - bw / 2, L.floorY - 26, bw, 46, 18); ctx.fill();
    ctx.fillStyle = '#fff5ea'; ctx.beginPath(); ctx.ellipse(L.cx, L.floorY - 22, bw * 0.44, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6c79c7'; ctx.beginPath(); ctx.roundRect(L.cx - bw / 2 + 6, L.floorY - 8, bw - 12, 36, 14); ctx.fill();
    const lx = lampPos.x; const ly = lampPos.y;
    ctx.strokeStyle = '#d4c39c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly - 16); ctx.stroke();
    ctx.strokeStyle = '#f5d27a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(lx + 16, ly + 4); ctx.lineTo(lx + 16, ly + 36); ctx.stroke();
    ctx.fillStyle = '#ffd96b'; ctx.beginPath(); ctx.arc(lx + 16, ly + 39, 6.5, 0, Math.PI * 2); ctx.fill();
    if (!pet.isSleeping) {
      const glow = ctx.createRadialGradient(lx, ly + 6, 8, lx, ly + 6, 120);
      glow.addColorStop(0, 'rgba(255,232,148,0.62)'); glow.addColorStop(1, 'rgba(255,232,148,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly + 6, 120, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = pet.isSleeping ? '#545d80' : '#ffea9f'; ctx.beginPath(); ctx.arc(lx, ly + 4, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d49d4b'; ctx.beginPath(); ctx.moveTo(lx - 28, ly + 8); ctx.quadraticCurveTo(lx, ly - 32, lx + 28, ly + 8); ctx.closePath(); ctx.fill();
  } finally { ctx.restore(); }
}

function drawOutdoorIslandBg(ctx, L, pet, t, isPatch, rawGlassesMode) {
  const themeKey = pet.dayTimeTheme || 'sunset';
  const th = SKY_THEMES[themeKey] || SKY_THEMES.sunset;
  const seaY = L.H * 0.54;
  const g = ctx.createLinearGradient(0, 0, 0, seaY + 20);
  g.addColorStop(0, th.top); g.addColorStop(0.5, th.mid); g.addColorStop(1, th.hor);
  ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, seaY + 20);
  ctx.save();
  try {
    if (themeKey === 'night') {
      for (let i = 0; i < 36; i += 1) {
        const sx = ((i * 157 + 23) % L.W); const sy = ((i * 73 + 11) % Math.max(80, seaY - 40)) + 10;
        ctx.fillStyle = `rgba(255,248,225,${(0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + i))).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(sx, sy, i % 4 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(L.W * 0.80, L.H * 0.20, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.top; ctx.beginPath(); ctx.arc(L.W * 0.80 + 10, L.H * 0.20 - 5, 21, 0, Math.PI * 2); ctx.fill();
    } else {
      const sunX = L.W * 0.78; const sunY = L.H * (themeKey === 'day' ? 0.19 : 0.34);
      const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 140);
      halo.addColorStop(0, 'rgba(255,244,200,0.85)'); halo.addColorStop(1, 'rgba(255,214,132,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, sunY, 140, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5cf'; ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = th.m1;
    ctx.beginPath(); ctx.moveTo(0, seaY); ctx.quadraticCurveTo(L.W * 0.22, seaY - 95, L.W * 0.48, seaY - 22); ctx.quadraticCurveTo(L.W * 0.76, seaY - 105, L.W, seaY - 12); ctx.lineTo(L.W, seaY + 8); ctx.lineTo(0, seaY + 8); ctx.closePath(); ctx.fill();
    const sea = ctx.createLinearGradient(0, seaY, 0, L.H); sea.addColorStop(0, th.sea1); sea.addColorStop(1, th.sea2);
    ctx.fillStyle = sea; ctx.fillRect(0, seaY, L.W, L.H - seaY);

    const meadow = ctx.createRadialGradient(L.cx, L.floorY - 60, 40, L.cx, L.floorY + 30, Math.max(L.W, 420) * 0.65);
    meadow.addColorStop(0, (themeKey === 'night' || isPatch) ? '#327858' : '#7ad66c');
    meadow.addColorStop(0.65, (themeKey === 'night' || isPatch) ? '#205240' : '#43a355');
    meadow.addColorStop(1, (themeKey === 'night' || isPatch) ? '#122f2a' : '#2a6f45');
    ctx.fillStyle = meadow; ctx.beginPath(); ctx.ellipse(L.cx, L.floorY + L.H * 0.14, L.W * 0.68, L.H * 0.28, 0, 0, Math.PI * 2); ctx.fill();

    const garden = Array.isArray(pet.equipped?.garden) ? pet.equipped.garden : [];
    if (garden.includes('garden_rainbow')) {
      ['rgba(255,105,120,0.34)','rgba(255,205,95,0.34)','rgba(110,235,160,0.34)','rgba(115,190,255,0.34)'].forEach((c, idx) => {
        ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(L.cx, L.floorY - 12, Math.min(L.W * 0.44, 240) - idx * 7, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      });
    }
    const px = Math.max(58, L.cx - 125 * L.S * 0.85); const py = L.floorY - 40;
    const hLvl = Math.round(clamp(pet.houseLevel, 1, 4, 1));
    ctx.fillStyle = hLvl >= 4 ? '#eaf3ff' : (hLvl === 3 ? '#eee6f8' : '#fff0db');
    ctx.beginPath(); ctx.roundRect(px - 32, py - 38 - hLvl * 10, 64, 38 + hLvl * 10, 9); ctx.fill();
    ctx.fillStyle = hLvl >= 4 ? '#f5c75d' : (hLvl === 3 ? '#6c58b8' : (hLvl === 2 ? '#5c78c8' : '#cf635a'));
    ctx.beginPath(); ctx.moveTo(px - 38, py - 36 - hLvl * 10); ctx.lineTo(px, py - 74 - hLvl * 14); ctx.lineTo(px + 38, py - 36 - hLvl * 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe27c'; ctx.beginPath(); ctx.arc(px, py - 24 - hLvl * 4, 7, 0, Math.PI * 2); ctx.fill();

    const sway = Math.sin(t * 1.5) * 3; const tx = Math.min(L.W - 50, L.cx + 128 * L.S * 0.82);
    ctx.fillStyle = '#6c4936'; ctx.fillRect(tx - 6, L.floorY - 92, 12, 54);
    ctx.fillStyle = themeKey === 'night' ? '#4998a8' : '#ff9ebc';
    ctx.beginPath(); ctx.arc(tx + sway, L.floorY - 102, 30, 0, Math.PI * 2); ctx.arc(tx - 20 + sway, L.floorY - 88, 22, 0, Math.PI * 2); ctx.arc(tx + 22 + sway, L.floorY - 88, 22, 0, Math.PI * 2); ctx.fill();

    const comp = pet.equipped?.companion;
    if (comp === 'comp_puppy') {
      const cx2 = L.cx + 88 * L.S * 0.65; const cy2 = L.floorY - 38 + Math.abs(Math.sin(t * 3.5)) * -5;
      ctx.fillStyle = '#f2be63'; ctx.beginPath(); ctx.ellipse(cx2, cy2, 16, 12, 0, 0, Math.PI * 2); ctx.arc(cx2 - 10, cy2 - 10, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d1729'; ctx.beginPath(); ctx.arc(cx2 - 13, cy2 - 11, 2.2, 0, Math.PI * 2); ctx.arc(cx2 - 6, cy2 - 11, 2.2, 0, Math.PI * 2); ctx.fill();
      drawCompanionGlasses(ctx, cx2 - 9.5, cy2 - 11, 0.85, rawGlassesMode);
    } else if (comp === 'comp_owl') {
      const ox = L.cx - 86 * L.S * 0.65; const oy = L.floorY - 120 + Math.sin(t * 2.3) * 8;
      ctx.fillStyle = '#f7fbff'; ctx.beginPath(); ctx.ellipse(ox, oy, 14, 16, 0, 0, Math.PI * 2); ctx.fill();
      drawCompanionGlasses(ctx, ox, oy - 3, 0.85, rawGlassesMode);
    } else if (comp === 'comp_dragon') {
      const dx = L.cx + 88 * L.S * 0.65; const dy = L.floorY - 115 + Math.sin(t * 3) * 8;
      ctx.fillStyle = '#73e2b2'; ctx.beginPath(); ctx.ellipse(dx, dy, 16, 11, 0, 0, Math.PI * 2); ctx.arc(dx - 11, dy - 7, 10, 0, Math.PI * 2); ctx.fill();
      drawCompanionGlasses(ctx, dx - 11, dy - 7, 0.8, rawGlassesMode);
    } else if (comp === 'comp_butterfly') {
      const bx = L.cx + Math.cos(t * 2.1) * 95; const by = L.floorY - 115 + Math.sin(t * 3.1) * 18;
      ctx.fillStyle = '#7cd7ff'; ctx.beginPath(); ctx.ellipse(bx - 7, by, 9, 6, -0.3, 0, Math.PI * 2); ctx.ellipse(bx + 7, by, 9, 6, 0.3, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawAnaglyphRoom(ctx, L, pet, room, t, col, spongePos, showerPos, lampPos, rawGlassesMode) {
  ctx.fillStyle = col.bg; ctx.fillRect(0, 0, L.W, L.H);
  ctx.save();
  try {
    ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, L.floorY - 10); ctx.lineTo(L.W, L.floorY - 10); ctx.stroke();

    if (room === 'play') {
      ctx.strokeStyle = col.anchorSoft; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, L.H * 0.54); ctx.quadraticCurveTo(L.W * 0.28, L.H * 0.36, L.W * 0.52, L.H * 0.50); ctx.quadraticCurveTo(L.W * 0.78, L.H * 0.34, L.W, L.H * 0.52); ctx.stroke();
      drawCircle(ctx, L.W * 0.78, L.H * 0.24, 22, col.obstacle, col.anchorSoft, 2);
      const px = Math.max(58, L.cx - 125 * L.S * 0.85); const py = L.floorY - 40;
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2; ctx.strokeRect(px - 28, py - 42, 56, 42);
      ctx.fillStyle = col.obstacle;
      ctx.beginPath(); ctx.moveTo(px - 34, py - 42); ctx.lineTo(px, py - 74); ctx.lineTo(px + 34, py - 42); ctx.closePath(); ctx.fill();
      if (pet.equipped?.companion) {
        const cx2 = L.cx + 88 * L.S * 0.65; const cy2 = L.floorY - 52 + Math.sin(t * 3) * 5;
        drawCircle(ctx, cx2, cy2, 14, col.obstacle, col.anchorSoft, 2);
        drawCompanionGlasses(ctx, cx2, cy2 - 2, 0.85, rawGlassesMode, col);
      }
    } else {
      const wx = clamp(L.W * 0.08, 16, 80, 28); const wy = L.H * 0.19; const ww = clamp(L.W * 0.24, 86, 170, 120); const wh = clamp(L.H * 0.20, 78, 130, 104);
      ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3; ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
      drawCircle(ctx, wx + ww * 0.72, wy + wh * 0.34, 12, col.obstacle, null);
      if (room === 'bath') {
        ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(showerPos.x, 0); ctx.lineTo(showerPos.x, showerPos.y); ctx.stroke();
        ctx.fillStyle = col.anchorSoft; ctx.fillRect(showerPos.x - 24, showerPos.y, 48, 8);
        ctx.fillStyle = col.target; ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(spongePos.x - 26, spongePos.y - 15, 52, 30, 10); ctx.fill(); ctx.stroke();
      } else if (room === 'sleep') {
        const lx = lampPos.x; const ly = lampPos.y;
        ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.fillStyle = pet.isSleeping ? col.anchorSoft : col.obstacle;
        ctx.beginPath(); ctx.moveTo(lx - 26, ly + 8); ctx.quadraticCurveTo(lx, ly - 26, lx + 26, ly + 8); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeStyle = col.anchorStrong; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(L.cx, L.floorY + 4, 52 * L.S * 0.65, 11 * L.S * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  } finally { ctx.restore(); }
}

function drawPoopAndFlies(ctx, x, y, t, scale = 1, anaglyphCol = null, isPatch = false) {
  ctx.save();
  try {
    ctx.translate(x, y); ctx.scale(scale, scale);
    const bodyCol = anaglyphCol ? anaglyphCol.obstacle : '#7a4b2a';
    const shadeCol = anaglyphCol ? anaglyphCol.obstacle : '#5c351b';
    const strokeCol = anaglyphCol ? anaglyphCol.anchorStrong : (isPatch ? '#161b2a' : '#3d2210');
    ctx.fillStyle = bodyCol; ctx.strokeStyle = strokeCol; ctx.lineWidth = isPatch ? 2.6 : 1.8;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -7, 13, 6.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shadeCol;
    ctx.beginPath(); ctx.moveTo(-7, -11); ctx.quadraticCurveTo(0, -23, 6, -15); ctx.quadraticCurveTo(9, -11, 6, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = anaglyphCol ? anaglyphCol.bg : '#fff';
    ctx.beginPath(); ctx.arc(-4.5, -6, 2.3, 0, Math.PI * 2); ctx.arc(4.5, -6, 2.3, 0, Math.PI * 2); ctx.fill();
    for (let f = 0; f < 3; f += 1) {
      const ang = t * (4.2 + f * 1.1) + f * 2.1;
      const fx = Math.cos(ang) * (18 + f * 4); const fy = -22 + Math.sin(ang * 1.5) * 7 - f * 3;
      ctx.fillStyle = anaglyphCol ? anaglyphCol.anchorStrong : 'rgba(235,245,255,0.82)';
      ctx.beginPath(); ctx.ellipse(fx - 3, fy - 2, 3.5, 2, -0.4, 0, Math.PI * 2); ctx.ellipse(fx + 3, fy - 2, 3.5, 2, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = anaglyphCol ? anaglyphCol.obstacle : '#202432';
      ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawMysteryChest(ctx, x, y, t, anaglyphCol = null, isPatch = false) {
  ctx.save();
  try {
    ctx.translate(x, y); ctx.rotate(Math.sin(t * 5) * 0.08);
    ctx.fillStyle = anaglyphCol ? anaglyphCol.obstacle : '#a85a2a';
    ctx.strokeStyle = anaglyphCol ? anaglyphCol.anchorStrong : (isPatch ? '#ffe585' : '#ffd562');
    ctx.lineWidth = isPatch ? 3.5 : 3;
    ctx.beginPath(); ctx.roundRect(-24, -14, 48, 30, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = anaglyphCol ? anaglyphCol.obstacle : '#c86f34';
    ctx.beginPath(); ctx.roundRect(-26, -24, 52, 15, [10, 10, 3, 3]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = anaglyphCol ? anaglyphCol.target : '#ffe585';
    ctx.fillRect(-5, -24, 10, 40);
    ctx.beginPath(); ctx.arc(0, -4, 5.5, 0, Math.PI * 2); ctx.fill();
  } finally { ctx.restore(); }
}

function drawPetBig(ctx, L, pet, t, state, room, visualMode, anaglyphCol, pose) {
  const chubRatio = clamp(pet.chubbiness ?? 28, 0, 100, 28) / 100;
  const kgExtra = clamp(((pet.weightKg ?? 4) - 4) / 8, 0, 1, 0);
  const fat = Math.max(chubRatio, kgExtra);

  const bodyRx = 27 + fat * 27; const bodyRy = 25 + fat * 14;
  const headRx = 29 + fat * 11; const headRy = 25 + fat * 5;
  const sleeping = Boolean(pet.isSleeping);
  const breathe = Math.sin(t * (sleeping ? 1.5 : 2.6)) * (sleeping ? 2.4 : 1.6);
  const headShake = state.shakeNoTimer > 0 ? Math.sin(t * 34) * 10 : 0;
  const wobble = (fat >= 0.55 && !sleeping ? Math.sin(t * 3.1) * 0.05 : 0) + (pose.rot || 0);
  const pal = FUR_PALETTES[pet.furColor] || FUR_PALETTES.cream;
  const eq = pet.equipped || {};
  const isAnaglyph = visualMode === 'dichoptic' && Boolean(anaglyphCol);
  const isPatch = visualMode === 'patch';

  ctx.save();
  try {
    if (!isAnaglyph) {
      ctx.fillStyle = 'rgba(10,16,28,0.28)';
      ctx.beginPath(); ctx.ellipse(L.cx + (pose.dx || 0), L.floorY + 2, (bodyRx + 14) * L.S * 0.72, 11 * L.S * 0.65, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.translate(L.cx + (pose.dx || 0), L.floorY - state.bounceY - (pose.dy || 0));
    ctx.scale(L.S * state.squashX * (pose.sx || 1), L.S * state.squashY * (pose.sy || 1));
    ctx.rotate(wobble);

    const cy = -30 - fat * 6 + breathe * 0.5;
    const headY = cy - 26 - fat * 5;

    if (eq.wings) {
      const wf = sleeping ? 0 : Math.sin(t * 4.5) * 6;
      ctx.fillStyle = isAnaglyph ? anaglyphCol.obstacle : (eq.wings === 'wings_angel' ? 'rgba(255,252,245,0.88)' : (eq.wings === 'wings_crystal' ? 'rgba(148,236,255,0.78)' : 'rgba(255,190,235,0.78)'));
      ctx.beginPath(); ctx.ellipse(-bodyRx - 10, cy - 14 + wf, 24, 14, -0.42, 0, Math.PI * 2); ctx.ellipse(bodyRx + 10, cy - 14 + wf, 24, 14, 0.42, 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = isAnaglyph ? anaglyphCol.obstacle : pal.dark; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bodyRx - 4, cy + 10); ctx.quadraticCurveTo(bodyRx + 20, cy + Math.sin(t * 3.8) * 7, bodyRx + 16, cy - 16); ctx.stroke();

    if (isAnaglyph) {
      ctx.fillStyle = anaglyphCol.target; ctx.strokeStyle = anaglyphCol.anchorStrong; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, cy + 5, bodyRx, bodyRy, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const bg = ctx.createRadialGradient(-9, cy - 4, 5, 0, cy + 6, bodyRx + 6);
      bg.addColorStop(0, pal.light); bg.addColorStop(0.65, pal.main); bg.addColorStop(1, pal.dark);
      ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, cy + 5, bodyRx, bodyRy, 0, 0, Math.PI * 2); ctx.fill();
      if (isPatch) { ctx.strokeStyle = '#191f30'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.fillStyle = pal.light; ctx.beginPath(); ctx.ellipse(0, cy + 9, bodyRx * 0.62, bodyRy * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.translate(headShake, 0);
    const earMain = isAnaglyph ? anaglyphCol.target : pal.main;
    const earInner = isAnaglyph ? anaglyphCol.obstacle : pal.ear;

    if (pet.species === 'bunny') {
      [-15, 15].forEach((dx) => {
        ctx.fillStyle = earMain; ctx.beginPath(); ctx.ellipse(dx, headY - 33, 9, 23, dx < 0 ? -0.15 : 0.15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = earInner; ctx.beginPath(); ctx.ellipse(dx, headY - 32, 4.5, 14, dx < 0 ? -0.15 : 0.15, 0, Math.PI * 2); ctx.fill();
      });
    } else if (pet.species === 'dragon') {
      [-15, 15].forEach((dx) => { ctx.fillStyle = isAnaglyph ? anaglyphCol.obstacle : '#f5cb69'; ctx.beginPath(); ctx.moveTo(dx - 5, headY - 17); ctx.lineTo(dx + (dx < 0 ? -6 : 6), headY - 35); ctx.lineTo(dx + 5, headY - 17); ctx.closePath(); ctx.fill(); });
    } else {
      const eh = pet.species === 'fox' ? 37 : 31;
      [-1, 1].forEach((s) => {
        ctx.fillStyle = earMain; ctx.beginPath(); ctx.moveTo(s * 8, headY - 16); ctx.lineTo(s * 27, headY - eh); ctx.lineTo(s * 27, headY - 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = earInner; ctx.beginPath(); ctx.moveTo(s * 13, headY - 15); ctx.lineTo(s * 23, headY - eh + 9); ctx.lineTo(s * 23, headY - 8); ctx.closePath(); ctx.fill();
      });
    }

    if (isAnaglyph) {
      ctx.fillStyle = anaglyphCol.target; ctx.strokeStyle = anaglyphCol.anchorStrong; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, headY, headRx, headRy, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const hg = ctx.createRadialGradient(-9, headY - 10, 5, 0, headY, headRx + 4);
      hg.addColorStop(0, pal.light); hg.addColorStop(0.68, pal.main); hg.addColorStop(1, pal.dark);
      ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(0, headY, headRx, headRy, 0, 0, Math.PI * 2); ctx.fill();
      if (isPatch) { ctx.strokeStyle = '#191f30'; ctx.lineWidth = 3; ctx.stroke(); }
    }

    const dirtCount = Math.round(clamp(pet.dirtSpots || 0, 0, 4, 0));
    for (let i = 0; i < dirtCount; i += 1) {
      const [dx, dy, dr] = DIRT_OFFSETS[i];
      ctx.fillStyle = isAnaglyph ? anaglyphCol.obstacle : 'rgba(112,78,52,0.78)';
      ctx.beginPath(); ctx.ellipse(dx, cy + dy, dr, dr * 0.72, i * 0.5, 0, Math.PI * 2); ctx.fill();
    }

    const happySquint = state.pettingTimer > 0;
    const blink = happySquint || (sleeping && !state.mouthOpen) || state.showerTimer > 0.2 || (t % 4.6) > 4.44;
    const tired = !sleeping && (pet.energy ?? 90) < 42;
    const lookX = sleeping ? 0 : clamp(state.lookDx, -3.2, 3.2, 0);
    const lookY = sleeping ? 0 : clamp(state.lookDy, -2.6, 2.6, 0);

    [-11, 11].forEach((dx, eIdx) => {
      const winkClosed = pose.wink && eIdx === 1;
      if (blink || winkClosed) {
        ctx.strokeStyle = isAnaglyph ? anaglyphCol.bg : '#241c2e'; ctx.lineWidth = 2.8;
        ctx.beginPath();
        if (happySquint || winkClosed) ctx.arc(dx, headY + 1, 5.2, Math.PI + 0.15, Math.PI * 2 - 0.15);
        else ctx.arc(dx, headY - 1, 5.2, 0.15, Math.PI - 0.15);
        ctx.stroke();
      } else {
        ctx.fillStyle = isAnaglyph ? anaglyphCol.anchorStrong : '#ffffff';
        ctx.beginPath(); ctx.ellipse(dx, headY - 2, 6.2, tired ? 4.4 : 7.0, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isAnaglyph ? anaglyphCol.bg : '#1d1729';
        ctx.beginPath(); ctx.ellipse(dx + lookX * 0.75, headY - 2 + lookY * 0.65, 4.1, tired ? 3.2 : 4.8, 0, 0, Math.PI * 2); ctx.fill();
        if (!isAnaglyph) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(dx + lookX * 0.75 - 1.4, headY - 4 + lookY * 0.6, 1.7, 0, Math.PI * 2); ctx.fill(); }
      }
    });

    ctx.fillStyle = isAnaglyph ? anaglyphCol.obstacle : 'rgba(255,140,168,0.46)';
    ctx.beginPath(); ctx.ellipse(-18 - fat * 5, headY + 5, 5.5 + fat * 2.5, 3.4, 0, 0, Math.PI * 2); ctx.ellipse(18 + fat * 5, headY + 5, 5.5 + fat * 2.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isAnaglyph ? anaglyphCol.bg : '#e07a94'; ctx.beginPath(); ctx.arc(0, headY + 3, 2.8, 0, Math.PI * 2); ctx.fill();

    const mDark = isAnaglyph ? anaglyphCol.bg : '#7f2c46';
    const mLine = isAnaglyph ? anaglyphCol.bg : '#47303f';
    if (state.mouthOpen) { ctx.fillStyle = mDark; ctx.beginPath(); ctx.ellipse(0, headY + 11, 8.5, 9.5, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (state.chewTimer > 0) { const mR = 4 + Math.abs(Math.sin(t * 26)) * 4.5; ctx.fillStyle = mDark; ctx.beginPath(); ctx.ellipse(0, headY + 10, mR + 2, mR, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.strokeStyle = mLine; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-3.5, headY + 6.5, 3.5, 0.1, Math.PI - 0.1); ctx.arc(3.5, headY + 6.5, 3.5, 0.1, Math.PI - 0.1); ctx.stroke(); }

    const hatCol = isAnaglyph ? anaglyphCol.obstacle : null;
    if (sleeping && room === 'sleep') {
      ctx.fillStyle = hatCol || '#5c6bc0'; ctx.beginPath(); ctx.moveTo(-24, headY - 18); ctx.quadraticCurveTo(2, headY - 56, 34, headY - 22); ctx.lineTo(22, headY - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = isAnaglyph ? anaglyphCol.anchorStrong : '#eef2ff'; ctx.beginPath(); ctx.ellipse(0, headY - 20, 26, 5.5, 0, 0, Math.PI * 2); ctx.arc(34, headY - 20, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (eq.hat === 'hat_crown' || eq.hat === 'hat_tiara') {
      ctx.fillStyle = hatCol || '#ffd562'; ctx.beginPath(); ctx.moveTo(-14, headY - 23); ctx.lineTo(-11, headY - 37); ctx.lineTo(-4, headY - 28); ctx.lineTo(0, headY - 40); ctx.lineTo(4, headY - 28); ctx.lineTo(11, headY - 37); ctx.lineTo(14, headY - 23); ctx.closePath(); ctx.fill();
    } else if (eq.hat === 'hat_sakura') {
      [-14, -5, 5, 14].forEach((dx, i) => { ctx.fillStyle = hatCol || (i % 2 === 0 ? '#ff9dc3' : '#ffd5e7'); ctx.beginPath(); ctx.arc(dx, headY - 23 + Math.abs(dx) * 0.12, 5.2, 0, Math.PI * 2); ctx.fill(); });
    } else if (eq.hat === 'hat_headphones') {
      ctx.strokeStyle = hatCol || '#47d7ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, headY - 4, headRx + 1, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = hatCol || '#252b48'; ctx.beginPath(); ctx.roundRect(-headRx - 5, headY - 12, 9, 18, 4); ctx.roundRect(headRx - 4, headY - 12, 9, 18, 4); ctx.fill();
    } else if (eq.hat === 'hat_wizard') {
      ctx.fillStyle = hatCol || '#4d3b9e'; ctx.beginPath(); ctx.ellipse(0, headY - 23, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-15, headY - 24); ctx.lineTo(3, headY - 56); ctx.lineTo(15, headY - 24); ctx.closePath(); ctx.fill();
    } else if (eq.hat === 'hat_bow') {
      ctx.fillStyle = hatCol || '#ff6d9c'; ctx.beginPath(); ctx.ellipse(-8, headY - 26, 9, 6, -0.25, 0, Math.PI * 2); ctx.ellipse(8, headY - 26, 9, 6, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hatCol || '#ffd562'; ctx.beginPath(); ctx.arc(0, headY - 26, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    if (!isAnaglyph) {
      const thought = getNeedThoughtIcon(pet);
      if (thought && !state.chewTimer && !state.mouthOpen && !sleeping) {
        const bx = headRx + 18; const by = headY - 26 + Math.sin(t * 2.5) * 3;
        ctx.fillStyle = 'rgba(255,252,245,0.95)';
        ctx.beginPath(); ctx.arc(bx - 16, by + 18, 3.8, 0, Math.PI * 2); ctx.arc(bx - 10, by + 11, 5.5, 0, Math.PI * 2); ctx.arc(bx, by, 17, 0, Math.PI * 2); ctx.fill();
        ctx.font = '19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(thought, bx, by + 1);
      }
    }
  } finally { ctx.restore(); }
}

function drawBall(ctx, ball, floorY, anaglyphCol = null, isPatch = false) {
  ctx.save();
  try {
    ctx.translate(ball.x, ball.y); ctx.rotate(ball.rot);
    if (anaglyphCol) {
      drawCircle(ctx, 0, 0, ball.r, anaglyphCol.target, anaglyphCol.anchorStrong, 3);
      drawStar(ctx, 0, 0, ball.r * 0.52, anaglyphCol.bg, null);
    } else {
      ctx.fillStyle = '#ff85b3'; ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe57f'; ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#6ec6ff'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, ball.r, -Math.PI * 0.5, 0.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = isPatch ? '#191f30' : '#fff'; ctx.lineWidth = isPatch ? 3.5 : 2.5; ctx.beginPath(); ctx.arc(0, 0, ball.r - 1, 0, Math.PI * 2); ctx.stroke();
    }
  } finally { ctx.restore(); }
}

export function mountWorldScene(canvas, opts = {}) {
  const {
    getPetState, getRoom, getVisualMode, getRawGlassesMode,
    onPetTap, onPetPurr, onWakeByAction, onMysteryBoxTap, onPoopTap,
    onPlantTap, onStarCatch, onDecorMoved, onBallBounce, onSoapAdd, onBathClean, onLampToggle, onFoodDropped
  } = opts;
  if (!canvas) return { startFoodDrag: () => {}, feedAnimated: () => {}, triggerCelebration: () => {}, triggerTrick: () => {}, triggerPlantBloom: () => {}, triggerBoxOpen: () => {}, triggerShakeNo: () => {}, startShower: () => {}, getFoamCount: () => 0, destroy: () => {} };

  const ctx = canvas.getContext('2d');
  let cssW = 390; let cssH = 480; let dpr = 1;
  let L = computeLayout(cssW, cssH, false);

  const weatherParts = Array.from({ length: 12 }, (_, i) => ({ x: (i * 53) % 400, y: (i * 41) % 340, vx: 12 + (i % 3) * 6, vy: 14 + (i % 4) * 5 }));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(240, Math.round(rect.width || canvas.parentElement?.clientWidth || 390));
    cssH = Math.max(280, Math.round(rect.height || canvas.parentElement?.clientHeight || 480));
    dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    L = computeLayout(cssW, cssH, (getVisualMode?.() || 'normal') === 'patch');
    if (!sponge.dragging) { sponge.x = Math.max(54, L.cx - 102); sponge.y = L.floorY - 8; }
    if (ball.y === 0) { ball.x = Math.min(L.W - 50, L.cx + 95); ball.y = L.floorY - 12; }
  }

  let rafId = null; let lastRaw = performance.now(); let t = 0; let destroyed = false;
  let bounceY = 0; let bounceVel = 0; let squashX = 1; let squashY = 1;
  let chewTimer = 0; let shakeNoTimer = 0; let showerTimer = 0; let zzzTimer = 0;
  let petting = false; let pettingTimer = 0; let lastPurrAt = 0; let rainbowTimer = 0;
  let lookDx = 0; let lookDy = 0;
  let activeTrick = null;
  let shootingStar = null; let nextStarTimer = 6;
  let dragDecor = null;

  const sparks = []; const foam = []; const drops = []; const crumbs = [];
  const sponge = { x: 120, y: 340, dragging: false };
  const ball = { x: 260, y: 0, vx: 0, vy: 0, r: 26, rot: 0 };
  let activeFood = null;

  function toLocal(clientX, clientY) { const r = canvas.getBoundingClientRect(); return { x: clientX - r.left, y: clientY - r.top }; }

  function triggerCelebration(kind = 'pet', customIco = null) {
    bounceVel = kind === 'levelup' ? 230 : (kind === 'clean' ? 190 : 140);
    squashX = 1.16; squashY = 0.86;
    const count = kind === 'levelup' ? 12 : (kind === 'clean' ? 10 : 5);
    const ico = customIco || (kind === 'clean' ? '✨' : (kind === 'levelup' ? '⭐' : '💛'));
    for (let i = 0; i < count; i += 1) sparks.push({ x: L.cx + (Math.random() - 0.5) * 90, y: L.bodyY - 26 + (Math.random() - 0.5) * 40, vy: -42 - Math.random() * 38, life: 1.1 + Math.random() * 0.4, maxLife: 1.4, icon: ico });
  }

  function triggerTrick(trickId) {
    activeTrick = { id: trickId, life: 1.15, dur: 1.15 };
    if (trickId === 'wink_heart') triggerCelebration('pet', '💖');
  }

  function triggerPlantBloom() {
    const pp = getPlantPos(L);
    ['🌸', '✨', '💎', '🦋'].forEach((ic, idx) => sparks.push({ x: pp.x + (idx - 1.5) * 14, y: pp.y - 42, vy: -45 - idx * 8, life: 1.5, maxLife: 1.5, icon: ic }));
  }

  function triggerBoxOpen(rewardIco = '🧁') {
    bounceVel = 240; squashX = 1.18; squashY = 0.84;
    const bp = getMysteryBoxPos(getRoom?.() || 'kitchen');
    ['✨', '💎', rewardIco, '⭐', '🎉', rewardIco].forEach((ic, idx) => sparks.push({ x: bp.x + (idx - 2.5) * 18, y: bp.y - 16, vy: -52 - idx * 8, life: 1.5, maxLife: 1.5, icon: ic }));
  }

  function triggerShakeNo() { shakeNoTimer = 0.72; sparks.push({ x: L.cx, y: L.mouthY - 46 * L.S, vy: -30, life: 0.9, maxLife: 0.9, icon: '🙅' }); }
  function spawnCrumbs(x, y, color = '#ffe08a') { for (let i = 0; i < 6; i += 1) crumbs.push({ x, y, vx: (Math.random() - 0.5) * 180, vy: -60 - Math.random() * 110, life: 0.65, r: 3 + Math.random() * 3, color }); }

  function beginBiting(food) {
    activeFood = { ...food, x: L.cx, y: L.mouthY, mode: 'bite', timer: 0.96, bites: 3 };
    chewTimer = 0.96; spawnCrumbs(L.cx, L.mouthY);
    squashX = food.overfed ? 1.24 : 1.12; squashY = food.overfed ? 0.80 : 0.90;
    if (food.overfed) sparks.push({ x: L.cx, y: L.mouthY - 36 * L.S, vy: -36, life: 1.0, maxLife: 1.0, icon: '🎈' });
  }

  function startFoodDrag(foodId, ico, clientX, clientY) { const p = toLocal(clientX, clientY); activeFood = { id: foodId, ico, x: p.x, y: p.y, mode: 'drag', timer: 0, bites: 3, vx: 0, vy: 0, overfed: false }; }
  function feedAnimated(foodId, ico, isFull = false, overfed = false) { activeFood = { id: foodId, ico, x: L.cx, y: L.H - 26, mode: 'fly', timer: 0, bites: 3, vx: 0, vy: 0, overfed }; }
  function startShower() { onWakeByAction?.(); showerTimer = 1.75; drops.length = 0; for (let i = 0; i < 20; i += 1) drops.push({ x: L.cx - 56 + Math.random() * 112, y: 74 + Math.random() * 140, vy: 340 + Math.random() * 150 }); }
  function addSoapAt(x, y) {
    if (Math.hypot(x - L.cx, y - L.bodyY) > 62 * L.S || foam.length >= 28) return;
    onWakeByAction?.();
    foam.push({ x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 22, r: (10 + Math.random() * 9) * clamp(L.S * 0.65, 0.9, 1.5, 1) });
    onSoapAdd?.(foam.length); squashX = 1.06; squashY = 0.95;
  }

  function getLampPos() { return { x: Math.min(L.W - 58, L.cx + Math.min(115, L.W * 0.28)), y: clamp(L.H * 0.22, 86, 130, 108) }; }
  function getShowerPos() { return { x: L.cx, y: clamp(L.H * 0.14, 58, 92, 74) }; }
  function getMysteryBoxPos(room) {
    const x = room === 'bath' ? Math.min(L.W - 52, L.cx + Math.min(112, L.W * 0.27)) : Math.max(52, L.cx - Math.min(112, L.W * 0.27));
    return { x, y: L.floorY - 12 };
  }

  function onPointerDown(e) {
    const p = toLocal(e.clientX, e.clientY);
    const room = getRoom?.() || 'play';
    const pet = getPetState?.();

    if (shootingStar && Math.hypot(p.x - shootingStar.x, p.y - shootingStar.y) <= 38) {
      sparks.push({ x: shootingStar.x, y: shootingStar.y, vy: -42, life: 1.2, maxLife: 1.2, icon: '💎' });
      shootingStar = null; onStarCatch?.(); return;
    }

    const poops = getPoopPositions(L, pet?.poopCount || 0);
    for (let i = 0; i < poops.length; i += 1) {
      if (Math.hypot(p.x - poops[i].x, p.y - poops[i].y) <= 34) { triggerCelebration('clean', '✨'); onPoopTap?.(); return; }
    }

    if (room !== 'sleep' && pet?.daily?.mysteryBoxReady && !pet?.daily?.mysteryBoxOpened) {
      const bp = getMysteryBoxPos(room);
      if (Math.hypot(p.x - bp.x, p.y - bp.y) <= 46) { onMysteryBoxTap?.(); return; }
    }

    if (room === 'play') {
      const pp = getPlantPos(L);
      if (Math.hypot(p.x - pp.x, p.y - (pp.y - 26)) <= 36) { onPlantTap?.(); return; }
      if (Math.hypot(p.x - ball.x, p.y - ball.y) <= ball.r + 28) {
        ball.vy = -380; ball.vx = p.x < ball.x ? 150 : -150;
        bounceVel = 140; squashX = 1.14; squashY = 0.88;
        sparks.push({ x: ball.x, y: ball.y - 24, vy: -40, life: 0.8, maxLife: 0.8, icon: '⚽' });
        onBallBounce?.(); return;
      }
    }

    if (room === 'sleep') {
      const lp = getLampPos();
      if (Math.hypot(p.x - lp.x, p.y - (lp.y + 12)) <= 56) { onLampToggle?.(); return; }
    }
    if (room === 'bath') {
      const sh = getShowerPos();
      if (Math.hypot(p.x - sh.x, p.y - sh.y) <= 58) { startShower(); return; }
      if (Math.hypot(p.x - sponge.x, p.y - sponge.y) <= 44) { sponge.dragging = true; sponge.x = p.x; sponge.y = p.y; return; }
      if (Math.hypot(p.x - L.cx, p.y - L.bodyY) <= 68 * L.S) { sponge.dragging = true; sponge.x = p.x; sponge.y = p.y; addSoapAt(p.x, p.y); return; }
    }

    if (Math.hypot(p.x - L.cx, p.y - L.bodyY) <= 72 * L.S) {
      petting = true; pettingTimer = 0.35;
      triggerCelebration('pet'); onPetTap?.(); return;
    }

    // Przeciągane mebelki/ozdoby w pokoju!
    const decors = (pet?.roomDecors?.placed || []).filter((d) => d.room === room);
    for (let i = decors.length - 1; i >= 0; i -= 1) {
      const dx = (decors[i].xPct / 100) * L.W;
      const dy = (decors[i].yPct / 100) * L.H;
      if (Math.hypot(p.x - dx, p.y - dy) <= 32) {
        dragDecor = { id: decors[i].id, room, x: p.x, y: p.y };
        return;
      }
    }
  }

  function onPointerMove(e) {
    const p = toLocal(e.clientX, e.clientY);
    lookDx = (p.x - L.cx) / 48; lookDy = (p.y - L.mouthY) / 48;
    if (activeFood && activeFood.mode === 'drag') { activeFood.x = p.x; activeFood.y = p.y; return; }
    if (sponge.dragging && (getRoom?.() || 'play') === 'bath') { sponge.x = p.x; sponge.y = p.y; addSoapAt(p.x, p.y); return; }
    if (dragDecor) { dragDecor.x = clamp(p.x, L.W * 0.1, L.W * 0.9, p.x); dragDecor.y = clamp(p.y, L.H * 0.24, L.H * 0.78, p.y); return; }
    if (petting && Math.hypot(p.x - L.cx, p.y - L.bodyY) <= 76 * L.S) {
      pettingTimer = 0.45;
      const nowMs = performance.now();
      if (nowMs - lastPurrAt >= 260) {
        lastPurrAt = nowMs;
        sparks.push({ x: p.x + (Math.random() - 0.5) * 20, y: p.y - 14, vy: -36, life: 0.9, maxLife: 0.9, icon: '💖' });
        onPetPurr?.();
      }
    }
  }

  function onPointerUp() {
    petting = false;
    if (dragDecor) {
      const xPct = Math.round((dragDecor.x / Math.max(1, L.W)) * 100);
      const yPct = Math.round((dragDecor.y / Math.max(1, L.H)) * 100);
      onDecorMoved?.(dragDecor.id, dragDecor.room, xPct, yPct);
      dragDecor = null;
    }
    if (activeFood && activeFood.mode === 'drag') {
      const f = activeFood;
      if (Math.hypot(f.x - L.cx, f.y - L.mouthY) <= 76 * L.S) {
        const res = onFoodDropped?.(f.id);
        if (res?.ok) beginBiting({ ...f, overfed: Boolean(res.overfed) });
        else activeFood = null;
      } else activeFood = null;
    }
    if (sponge.dragging) { sponge.dragging = false; sponge.x = Math.max(54, L.cx - 102); sponge.y = L.floorY - 8; }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(canvas);
  resize();

  function tick(now) {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0, (now - lastRaw) / 1000));
    lastRaw = now;
    if (document.hidden) return;

    t += dt;
    if (chewTimer > 0) chewTimer = Math.max(0, chewTimer - dt);
    if (shakeNoTimer > 0) shakeNoTimer = Math.max(0, shakeNoTimer - dt);
    if (pettingTimer > 0) pettingTimer = Math.max(0, pettingTimer - dt);
    if (rainbowTimer > 0) rainbowTimer = Math.max(0, rainbowTimer - dt);
    if (activeTrick) { activeTrick.life -= dt; if (activeTrick.life <= 0) activeTrick = null; }
    squashX += (1 - squashX) * Math.min(1, dt * 10); squashY += (1 - squashY) * Math.min(1, dt * 10);
    if (bounceY > 0 || bounceVel > 0) { bounceY += bounceVel * dt; bounceVel -= 620 * dt; if (bounceY < 0) { bounceY = 0; bounceVel = 0; } }

    const pet = getPetState?.() || { species: 'cat', furColor: 'cream', dayTimeTheme: 'sunset', roomTheme: 'lavender', houseLevel: 1, chubbiness: 28, weightKg: 4, dirtSpots: 0, poopCount: 0, isSleeping: false, equipped: { garden: [] }, daily: {}, gardenPlant: {}, roomDecors: { placed: [] } };
    const room = getRoom?.() || 'play';
    const visualMode = getVisualMode?.() || 'normal';
    const rawGlasses = getRawGlassesMode?.() || visualMode;
    const isPatch = visualMode === 'patch';
    const isAnaglyph = visualMode === 'dichoptic';
    L = computeLayout(cssW, cssH, isPatch);

    let anaglyphCol = null;
    if (isAnaglyph) {
      const cfg = loadParentConfig();
      anaglyphCol = computePalette(getActiveProfile(), {
        level: 1, rightEyeContrast: cfg.rightEyeContrast, scaleTargetContrast: false,
        allowRoleRotation: cfg.allowRoleRotation, rolesSwapped: cfg.rolesSwapped, previewMode: 'anaglyph', therapyMode: 'dichoptic'
      });
    }

    // Pogoda & Spadająca gwiazda
    weatherParts.forEach((p, idx) => {
      p.x = (p.x + p.vx * dt) % (L.W + 20);
      p.y = (p.y + ((pet.dayTimeTheme === 'night' ? Math.sin(t * 2 + idx) * 12 : p.vy)) * dt + L.H * 0.65) % (L.H * 0.65);
    });
    if (room === 'play') {
      if (shootingStar) {
        shootingStar.x += shootingStar.vx * dt; shootingStar.y += shootingStar.vy * dt;
        if (shootingStar.x > L.W + 40 || shootingStar.y > L.H * 0.55) shootingStar = null;
      } else {
        nextStarTimer -= dt;
        if (nextStarTimer <= 0) {
          nextStarTimer = 15 + Math.random() * 8;
          shootingStar = { x: -20, y: L.H * (0.14 + Math.random() * 0.18), vx: 95, vy: 24 };
        }
      }
    } else shootingStar = null;

    let mouthOpen = false;
    if (activeFood) {
      lookDx = (activeFood.x - L.cx) / 36; lookDy = (activeFood.y - L.mouthY) / 36;
      if (activeFood.mode === 'drag' && Math.hypot(activeFood.x - L.cx, activeFood.y - L.mouthY) <= 84 * L.S) mouthOpen = true;
      else if (activeFood.mode === 'fly') { activeFood.y += (L.mouthY - activeFood.y) * Math.min(1, dt * 11); mouthOpen = true; if (Math.abs(activeFood.y - L.mouthY) < 12) beginBiting(activeFood); }
      else if (activeFood.mode === 'bite') {
        activeFood.timer -= dt; const prevB = activeFood.bites; activeFood.bites = Math.max(0, Math.ceil(activeFood.timer / 0.32));
        if (activeFood.bites < prevB) spawnCrumbs(L.cx, L.mouthY, isAnaglyph ? anaglyphCol.target : '#ffe08a');
        if (activeFood.timer <= 0) activeFood = null;
      }
    }

    if (room === 'play') {
      ball.vy += 900 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.rot += ball.vx * dt * 0.04;
      if (ball.y > L.floorY - 12) { ball.y = L.floorY - 12; ball.vy = Math.abs(ball.vy) > 65 ? -Math.abs(ball.vy) * 0.56 : 0; ball.vx *= 0.86; }
      if (ball.x < 40) { ball.x = 40; ball.vx = Math.abs(ball.vx); }
      if (ball.x > L.W - 40) { ball.x = L.W - 40; ball.vx = -Math.abs(ball.vx); }
    }

    if (showerTimer > 0) {
      showerTimer -= dt;
      for (let i = 0; i < drops.length; i += 1) { drops[i].y += drops[i].vy * dt; if (drops[i].y > L.floorY + 12) { drops[i].y = getShowerPos().y + 12; drops[i].x = L.cx - 56 + Math.random() * 112; } }
      if (foam.length > 0 && Math.random() < dt * 18) foam.pop();
      if (showerTimer <= 0) { drops.length = 0; foam.length = 0; rainbowTimer = 6.5; triggerCelebration('clean'); onBathClean?.(); }
    }

    if (pet.isSleeping && room === 'sleep') { zzzTimer -= dt; if (zzzTimer <= 0) { zzzTimer = 1.05; sparks.push({ x: L.cx + 28 * L.S * 0.7, y: L.mouthY - 26 * L.S * 0.7, vy: -28, life: 1.7, maxLife: 1.7, icon: '💤' }); } }

    if (isAnaglyph) drawAnaglyphRoom(ctx, L, pet, room, t, anaglyphCol, sponge, getShowerPos(), getLampPos(), rawGlasses);
    else if (room === 'kitchen') drawKitchenBg(ctx, L, pet, t, isPatch);
    else if (room === 'bath') drawBathBg(ctx, L, pet, t, sponge, getShowerPos(), isPatch);
    else if (room === 'sleep') drawSleepBg(ctx, L, pet, t, getLampPos(), isPatch);
    else drawOutdoorIslandBg(ctx, L, pet, t, isPatch, rawGlasses);

    drawWeatherEffects(ctx, L, room, pet.dayTimeTheme || 'sunset', t, weatherParts, rainbowTimer / 6.5, isAnaglyph);
    if (shootingStar) drawShootingStar(ctx, shootingStar, anaglyphCol);

    // Przeciągane mebelki pokoju
    const placedDecors = (pet.roomDecors?.placed || []).filter((d) => d.room === room);
    for (let i = 0; i < placedDecors.length; i += 1) {
      const d = placedDecors[i];
      const isDrag = dragDecor && dragDecor.id === d.id && dragDecor.room === room;
      const dx = isDrag ? dragDecor.x : (d.xPct / 100) * L.W;
      const dy = isDrag ? dragDecor.y : (d.yPct / 100) * L.H;
      drawRoomDecorItem(ctx, d.id, dx, dy, anaglyphCol, isPatch);
    }

    if (room === 'play') {
      const pp = getPlantPos(L);
      drawGardenPlant(ctx, pp.x, pp.y, pet.gardenPlant, t, anaglyphCol, isPatch);
    }

    if (room !== 'sleep' && pet.daily?.mysteryBoxReady && !pet.daily?.mysteryBoxOpened) {
      const bp = getMysteryBoxPos(room);
      drawMysteryChest(ctx, bp.x, bp.y - Math.abs(Math.sin(t * 4.2)) * 12, t, anaglyphCol, isPatch);
    }

    const pose = computeTrickPose(activeTrick, t);
    drawPetBig(ctx, L, pet, t, { bounceY, squashX, squashY, chewTimer, shakeNoTimer, showerTimer, pettingTimer, mouthOpen, lookDx, lookDy }, room, visualMode, anaglyphCol, pose);
    if (pose.juggle) drawJuggleStars(ctx, L.cx, L.mouthY, L.S, t, anaglyphCol);

    const poops = getPoopPositions(L, pet.poopCount || 0);
    for (let i = 0; i < poops.length; i += 1) drawPoopAndFlies(ctx, poops[i].x, poops[i].y, t + i * 0.7, isPatch ? 1.15 : 1, anaglyphCol, isPatch);

    if (room === 'play') drawBall(ctx, ball, L.floorY, anaglyphCol, isPatch);

    if (foam.length > 0) {
      ctx.save();
      try {
        for (let i = 0; i < foam.length; i += 1) {
          const b = foam[i];
          ctx.fillStyle = isAnaglyph ? anaglyphCol.target : 'rgba(244,250,255,0.90)';
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        }
      } finally { ctx.restore(); }
    }

    if (showerTimer > 0) {
      ctx.save();
      try {
        ctx.strokeStyle = isAnaglyph ? anaglyphCol.target : 'rgba(138,220,255,0.85)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        for (let i = 0; i < drops.length; i += 1) { ctx.beginPath(); ctx.moveTo(drops[i].x, drops[i].y); ctx.lineTo(drops[i].x, drops[i].y + 20); ctx.stroke(); }
      } finally { ctx.restore(); }
    }

    if (activeFood) {
      const fScale = activeFood.mode === 'bite' ? clamp(activeFood.bites / 3, 0.35, 1, 0.5) : 1;
      if (isAnaglyph) drawCircle(ctx, activeFood.x, activeFood.y, 20 * fScale, anaglyphCol.target, anaglyphCol.anchorStrong, 2.5);
      else { ctx.save(); try { ctx.translate(activeFood.x, activeFood.y); ctx.scale(fScale, fScale); ctx.font = `${Math.round(clamp(54 * L.S * 0.58, 42, 76, 56))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(activeFood.ico, 0, 0); } finally { ctx.restore(); } }
    }

    for (let i = crumbs.length - 1; i >= 0; i -= 1) { const c = crumbs[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 420 * dt; c.life -= dt; if (c.life <= 0) { crumbs.splice(i, 1); continue; } ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); }
    if (pet.isSleeping && room === 'sleep' && !isAnaglyph) { ctx.fillStyle = 'rgba(8,12,34,0.42)'; ctx.fillRect(0, 0, L.W, L.H); }

    if (!isAnaglyph) {
      ctx.save();
      try {
        ctx.font = '24px system-ui, sans-serif'; ctx.textAlign = 'center';
        for (let i = sparks.length - 1; i >= 0; i -= 1) {
          const sp = sparks[i]; sp.y += sp.vy * dt; sp.life -= dt;
          if (sp.life <= 0) { sparks.splice(i, 1); continue; }
          ctx.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1, 0); ctx.fillText(sp.icon, sp.x, sp.y);
        }
      } finally { ctx.restore(); }
    }
  }

  rafId = window.requestAnimationFrame(tick);

  return {
    startFoodDrag, feedAnimated, triggerCelebration, triggerTrick, triggerPlantBloom, triggerBoxOpen, triggerShakeNo, startShower,
    getFoamCount: () => foam.length,
    destroy() {
      destroyed = true; if (rafId !== null) window.cancelAnimationFrame(rafId); ro?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown); window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp); window.removeEventListener('pointercancel', onPointerUp);
    }
  };
}
