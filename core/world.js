/**
 * Królestwo Leny MAX — Organiczny silnik sceny świata v5.0 (Pou-Style!)
 * Krok 7.2 | Brzuszek Pączusia, błotko, piana z gąbki, prysznic, szlafmyca + Zzz, piłeczka!
 */

import { clamp } from './storage.js';

export const WORLD_W = 900;
export const WORLD_H = 440;

const PET_CX = 456;
const PET_BASE_Y = 328;

const FUR_PALETTES = Object.freeze({
  cream:    { main: '#fff1d6', light: '#fffaf0', dark: '#d6b68a', ear: '#f4a8b8' },
  ginger:   { main: '#f3a45b', light: '#ffd4a3', dark: '#bd6b2d', ear: '#f6b3a4' },
  lavender: { main: '#d8c2ff', light: '#f1e7ff', dark: '#977bc8', ear: '#f5a9cc' },
  sky:      { main: '#a8dcff', light: '#dcf2ff', dark: '#619bc9', ear: '#ffb7d0' },
  mint:     { main: '#9ee8cd', light: '#d6faec', dark: '#54ab8e', ear: '#f8b5c8' },
  gold:     { main: '#ffd974', light: '#fff3c4', dark: '#c98e27', ear: '#ffafc3' }
});

const SKY_THEMES = Object.freeze({
  sunset: { top: '#241a4a', mid: '#8b4367', low: '#f49964', hor: '#ffd58f', sunY: 162, sea1: '#2e3369', sea2: '#1a244e', m1: '#493368', m2: '#332859' },
  day:    { top: '#2f82d8', mid: '#6bb8f5', low: '#b8e3ff', hor: '#e9f7ff', sunY: 96,  sea1: '#2b7db8', sea2: '#1b588f', m1: '#5c8cb8', m2: '#46739c' },
  night:  { top: '#080c24', mid: '#131d47', low: '#1e3063', hor: '#2b4378', sunY: 92,  sea1: '#0e193d', sea2: '#070d24', m1: '#18244f', m2: '#111a3c' }
});

const DIRT_OFFSETS = Object.freeze([
  [-14, 10, 8], [18, 2, 7], [-19, -22, 6.5], [14, -18, 6]
]);

function drawSkyAndAtmosphere(ctx, themeKey, t) {
  const th = SKY_THEMES[themeKey] || SKY_THEMES.sunset;
  const g = ctx.createLinearGradient(0, 0, 0, 310);
  g.addColorStop(0, th.top); g.addColorStop(0.45, th.mid); g.addColorStop(0.82, th.low); g.addColorStop(1, th.hor);
  ctx.fillStyle = g; ctx.fillRect(0, 0, WORLD_W, 310);

  ctx.save();
  try {
    if (themeKey === 'night') {
      for (let i = 0; i < 48; i += 1) {
        const sx = ((i * 197 + 41) % (WORLD_W - 20)) + 10;
        const sy = ((i * 89 + 19) % 190) + 12;
        ctx.fillStyle = `rgba(255,248,225,${(0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.1 + i))).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(sx, sy, (i % 4 === 0 ? 2 : 1.2), 0, Math.PI * 2); ctx.fill();
      }
      const aur = ctx.createLinearGradient(120, 35, 760, 145);
      aur.addColorStop(0, 'rgba(72,240,185,0)'); aur.addColorStop(0.32, 'rgba(72,240,185,0.22)'); aur.addColorStop(0.65, 'rgba(155,108,255,0.20)'); aur.addColorStop(1, 'rgba(72,240,185,0)');
      ctx.fillStyle = aur; ctx.beginPath(); ctx.moveTo(80, 120);
      for (let x = 80; x <= 820; x += 30) ctx.lineTo(x, 76 + Math.sin(x * 0.012 + t * 0.9) * 20);
      for (let x = 820; x >= 80; x -= 30) ctx.lineTo(x, 126 + Math.sin(x * 0.012 + t * 0.9 + 1.2) * 16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(740, th.sunY, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.top; ctx.beginPath(); ctx.arc(751, th.sunY - 6, 23, 0, Math.PI * 2); ctx.fill();
    } else {
      const sunX = themeKey === 'sunset' ? 680 : 730;
      const halo = ctx.createRadialGradient(sunX, th.sunY, 10, sunX, th.sunY, 155);
      halo.addColorStop(0, 'rgba(255,244,200,0.85)'); halo.addColorStop(0.35, 'rgba(255,214,132,0.34)'); halo.addColorStop(1, 'rgba(255,214,132,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, th.sunY, 155, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i += 1) {
        const shift = Math.sin(t * 0.35 + i) * 18;
        const ray = ctx.createLinearGradient(sunX, th.sunY, sunX - 240 - i * 90, 320);
        ray.addColorStop(0, 'rgba(255,236,184,0.16)'); ray.addColorStop(1, 'rgba(255,236,184,0)');
        ctx.fillStyle = ray; ctx.beginPath();
        ctx.moveTo(sunX - 18, th.sunY); ctx.lineTo(sunX + 24, th.sunY);
        ctx.lineTo(sunX - 180 - i * 95 + shift, 330); ctx.lineTo(sunX - 260 - i * 95 + shift, 330);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#fff5cf'; ctx.beginPath(); ctx.arc(sunX, th.sunY, 30, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = themeKey === 'night' ? 'rgba(130,155,215,0.12)' : (themeKey === 'sunset' ? 'rgba(255,212,188,0.34)' : 'rgba(255,255,255,0.68)');
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 255 + t * (7 + i * 2)) % (WORLD_W + 180)) - 90;
      const cy = 58 + (i % 3) * 32;
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.arc(cx + 24, cy - 8, 28, 0, Math.PI * 2); ctx.arc(cx + 52, cy, 22, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawMountainsAndOcean(ctx, themeKey, t) {
  const th = SKY_THEMES[themeKey] || SKY_THEMES.sunset;
  ctx.fillStyle = th.m1;
  ctx.beginPath(); ctx.moveTo(0, 290); ctx.quadraticCurveTo(130, 155, 280, 250); ctx.quadraticCurveTo(420, 145, 575, 245); ctx.quadraticCurveTo(735, 165, 900, 255); ctx.lineTo(900, 305); ctx.lineTo(0, 305); ctx.closePath(); ctx.fill();
  ctx.fillStyle = th.m2;
  ctx.beginPath(); ctx.moveTo(0, 305); ctx.quadraticCurveTo(190, 200, 385, 278); ctx.quadraticCurveTo(610, 195, 900, 286); ctx.lineTo(900, 315); ctx.lineTo(0, 315); ctx.closePath(); ctx.fill();
  const sea = ctx.createLinearGradient(0, 292, 0, WORLD_H);
  sea.addColorStop(0, th.sea1); sea.addColorStop(1, th.sea2);
  ctx.fillStyle = sea; ctx.fillRect(0, 292, WORLD_W, WORLD_H - 292);
  ctx.save();
  try {
    const refX = themeKey === 'sunset' ? 680 : 735;
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = themeKey === 'night' ? 'rgba(220,235,255,0.16)' : 'rgba(255,226,158,0.24)';
      ctx.beginPath(); ctx.ellipse(refX + Math.sin(t * 1.4 + i) * 6, 304 + i * 16, Math.max(10, 68 - i * 4 + Math.sin(t * 2.2 + i) * 10), 2.8, 0, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawIslandAndWaterfall(ctx, themeKey, t, gardenList) {
  if (gardenList.includes('garden_rainbow')) {
    ctx.save();
    try {
      ['rgba(255,105,120,0.34)', 'rgba(255,205,95,0.34)', 'rgba(110,235,160,0.34)', 'rgba(115,190,255,0.34)'].forEach((c, idx) => {
        ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(620, 315, 130 - idx * 7, Math.PI * 1.05, Math.PI * 1.92); ctx.stroke();
      });
    } finally { ctx.restore(); }
  }
  const rock = ctx.createLinearGradient(0, 315, 0, 422);
  rock.addColorStop(0, '#6e6058'); rock.addColorStop(1, '#3d363a');
  ctx.fillStyle = rock;
  ctx.beginPath(); ctx.moveTo(145, 340); ctx.quadraticCurveTo(185, 412, 435, 418); ctx.quadraticCurveTo(695, 412, 745, 340); ctx.closePath(); ctx.fill();

  const grass = ctx.createRadialGradient(420, 290, 40, 445, 340, 330);
  grass.addColorStop(0, themeKey === 'night' ? '#3d8a68' : '#7ad66c');
  grass.addColorStop(0.6, themeKey === 'night' ? '#25604d' : '#43a355');
  grass.addColorStop(1, themeKey === 'night' ? '#173e38' : '#2a6f45');
  ctx.fillStyle = grass; ctx.beginPath(); ctx.ellipse(445, 338, 308, 66, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  try {
    const wf = ctx.createLinearGradient(650, 326, 675, 414);
    wf.addColorStop(0, '#a6ecff'); wf.addColorStop(1, 'rgba(92,198,245,0.82)');
    ctx.fillStyle = wf; ctx.beginPath(); ctx.moveTo(646, 325); ctx.quadraticCurveTo(676, 332, 680, 412); ctx.lineTo(650, 412); ctx.quadraticCurveTo(648, 355, 636, 332); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const off = (t * 58 + i * 26) % 74;
      ctx.beginPath(); ctx.moveTo(652 + i * 7, 332 + off); ctx.lineTo(655 + i * 7, 344 + off); ctx.stroke();
    }
    const foamR = 14 + Math.sin(t * 5) * 2.5;
    ctx.fillStyle = 'rgba(235,250,255,0.65)'; ctx.beginPath(); ctx.ellipse(666, 412, foamR * 1.9, foamR * 0.55, 0, 0, Math.PI * 2); ctx.fill();

    const sway = Math.sin(t * 1.6) * 3;
    ctx.fillStyle = '#6c4936'; ctx.beginPath(); ctx.moveTo(192, 330); ctx.quadraticCurveTo(198, 280, 195 + sway * 0.4, 240); ctx.lineTo(208 + sway * 0.4, 240); ctx.quadraticCurveTo(212, 285, 218, 330); ctx.closePath(); ctx.fill();
    const lc1 = themeKey === 'night' ? '#4998a8' : '#ff9ebc';
    const lc2 = themeKey === 'night' ? '#70c4cf' : '#ffd0dc';
    [[182, 232, 34, lc1], [218, 224, 38, lc1], [202, 200, 34, lc2], [238, 242, 26, lc2]].forEach(([bx, by, r, c]) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bx + sway, by, r, 0, Math.PI * 2); ctx.fill();
    });
  } finally { ctx.restore(); }
}

function drawResidence(ctx, houseLevel, themeKey) {
  const lvl = Math.round(clamp(houseLevel, 1, 4, 1));
  const x = 278; const baseY = 314;
  const winGlow = themeKey === 'day' ? '#ffe8a8' : '#ffd86b';
  ctx.save();
  try {
    ctx.fillStyle = 'rgba(10,20,30,0.24)'; ctx.beginPath(); ctx.ellipse(x + 48, baseY + 4, 62 + lvl * 8, 13, 0, 0, Math.PI * 2); ctx.fill();
    if (lvl === 1) {
      ctx.fillStyle = '#f6e7cf'; ctx.beginPath(); ctx.roundRect(x, baseY - 56, 86, 56, 12); ctx.fill();
      ctx.fillStyle = '#cf635a'; ctx.beginPath(); ctx.moveTo(x - 10, baseY - 52); ctx.quadraticCurveTo(x + 43, baseY - 102, x + 96, baseY - 52); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7b4f39'; ctx.beginPath(); ctx.roundRect(x + 14, baseY - 32, 20, 32, [10, 10, 0, 0]); ctx.fill();
      ctx.fillStyle = winGlow; ctx.beginPath(); ctx.arc(x + 58, baseY - 28, 11, 0, Math.PI * 2); ctx.fill();
    } else if (lvl === 2) {
      ctx.fillStyle = '#fff0db'; ctx.beginPath(); ctx.roundRect(x - 10, baseY - 76, 112, 76, 12); ctx.fill();
      ctx.fillStyle = '#5c78c8'; ctx.beginPath(); ctx.moveTo(x - 18, baseY - 72); ctx.quadraticCurveTo(x + 46, baseY - 118, x + 110, baseY - 72); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8b5a3c'; ctx.beginPath(); ctx.roundRect(x + 36, baseY - 36, 22, 36, [11, 11, 0, 0]); ctx.fill();
      ctx.fillStyle = winGlow; [[x + 12, baseY - 52], [x + 76, baseY - 52], [x + 12, baseY - 22], [x + 76, baseY - 22]].forEach(([wx, wy]) => { ctx.beginPath(); ctx.roundRect(wx, wy, 16, 18, 6); ctx.fill(); });
    } else if (lvl === 3) {
      ctx.fillStyle = '#efe9f7'; ctx.beginPath(); ctx.roundRect(x - 6, baseY - 78, 104, 78, 10); ctx.fill();
      ctx.beginPath(); ctx.roundRect(x - 26, baseY - 104, 30, 104, 8); ctx.fill(); ctx.beginPath(); ctx.roundRect(x + 88, baseY - 104, 30, 104, 8); ctx.fill();
      ctx.fillStyle = '#6c58b8'; [[x - 11, baseY - 104, 22, 36], [x + 103, baseY - 104, 22, 36], [x + 46, baseY - 78, 34, 42]].forEach(([tx, ty, tw, th]) => { ctx.beginPath(); ctx.moveTo(tx - tw, ty + 2); ctx.lineTo(tx, ty - th); ctx.lineTo(tx + tw, ty + 2); ctx.closePath(); ctx.fill(); });
      ctx.fillStyle = '#654032'; ctx.beginPath(); ctx.roundRect(x + 34, baseY - 38, 24, 38, [12, 12, 0, 0]); ctx.fill();
      ctx.fillStyle = winGlow; ctx.beginPath(); ctx.arc(x - 11, baseY - 72, 6, 0, Math.PI * 2); ctx.arc(x + 103, baseY - 72, 6, 0, Math.PI * 2); ctx.arc(x + 46, baseY - 56, 8, 0, Math.PI * 2); ctx.fill();
    } else {
      const pal = ctx.createLinearGradient(x - 25, baseY - 120, x + 125, baseY); pal.addColorStop(0, '#fff7ff'); pal.addColorStop(1, '#d8e9ff');
      ctx.fillStyle = pal; ctx.beginPath(); ctx.roundRect(x - 12, baseY - 90, 120, 90, 12); ctx.fill();
      ctx.beginPath(); ctx.roundRect(x - 32, baseY - 122, 32, 122, 10); ctx.fill(); ctx.beginPath(); ctx.roundRect(x + 96, baseY - 122, 32, 122, 10); ctx.fill(); ctx.beginPath(); ctx.roundRect(x + 26, baseY - 134, 44, 60, 10); ctx.fill();
      ctx.fillStyle = '#f5c75d'; [[x - 16, baseY - 122, 22, 38], [x + 112, baseY - 122, 22, 38], [x + 48, baseY - 134, 30, 46]].forEach(([tx, ty, tw, th]) => { ctx.beginPath(); ctx.moveTo(tx - tw, ty + 2); ctx.quadraticCurveTo(tx, ty - th, tx + tw, ty + 2); ctx.closePath(); ctx.fill(); });
      ctx.fillStyle = winGlow; ctx.beginPath(); ctx.roundRect(x + 34, baseY - 42, 28, 42, [14, 14, 0, 0]); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 16, baseY - 84, 7, 0, Math.PI * 2); ctx.arc(x + 112, baseY - 84, 7, 0, Math.PI * 2); ctx.arc(x + 48, baseY - 102, 9, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawGardenDecor(ctx, gardenList, t) {
  ctx.save();
  try {
    if (gardenList.includes('garden_flowers')) {
      [[242, 344, '#ff8cb8'], [264, 354, '#ffd96b'], [372, 356, '#ff98b6'], [582, 348, '#ffd96b'], [604, 336, '#c7a2ff']].forEach(([fx, fy, fc]) => {
        ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(fx, fy, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5cc'; ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (gardenList.includes('garden_mushrooms')) {
      [[220, 352], [234, 360], [616, 354]].forEach(([mx, my], idx) => {
        ctx.fillStyle = `rgba(120,255,220,${(0.25 + 0.2 * Math.sin(t * 2.5 + idx)).toFixed(2)})`; ctx.beginPath(); ctx.arc(mx, my - 6, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff2df'; ctx.fillRect(mx - 2.5, my - 5, 5, 9);
        ctx.fillStyle = '#6cf0d4'; ctx.beginPath(); ctx.arc(mx, my - 6, 8, Math.PI, 0); ctx.fill();
      });
    }
    if (gardenList.includes('garden_fountain')) {
      const fx = 578; const fy = 316;
      ctx.fillStyle = '#dce8ff'; ctx.beginPath(); ctx.ellipse(fx, fy + 8, 28, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7ad4ff'; ctx.beginPath(); ctx.ellipse(fx, fy + 6, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(185,240,255,0.85)'; ctx.lineWidth = 2.5;
      const jet = 18 + Math.sin(t * 6) * 3;
      ctx.beginPath(); ctx.moveTo(fx, fy + 4); ctx.quadraticCurveTo(fx - 12, fy - jet, fx - 17, fy + 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx, fy + 4); ctx.quadraticCurveTo(fx + 12, fy - jet, fx + 17, fy + 5); ctx.stroke();
    }
    if (gardenList.includes('garden_lanterns')) {
      ctx.strokeStyle = 'rgba(245,212,132,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(212, 246); ctx.quadraticCurveTo(286, 272, 355, 248); ctx.stroke();
      for (let i = 0; i < 4; i += 1) {
        const lx = 232 + i * 36; const ly = 259 + Math.sin(i * 1.1) * 4;
        ctx.fillStyle = 'rgba(255,218,118,0.35)'; ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe588'; ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (gardenList.includes('garden_gazebo')) {
      const gx = 530; const gy = 292;
      ctx.strokeStyle = '#f3cb6c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx - 22, gy); ctx.lineTo(gx - 22, gy - 36); ctx.moveTo(gx + 22, gy); ctx.lineTo(gx + 22, gy - 36); ctx.stroke();
      ctx.fillStyle = '#f3cb6c'; ctx.beginPath(); ctx.moveTo(gx - 28, gy - 34); ctx.quadraticCurveTo(gx, gy - 58, gx + 28, gy - 34); ctx.closePath(); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawCompanion(ctx, companionId, t) {
  if (!companionId) return;
  ctx.save();
  try {
    if (companionId === 'comp_puppy') {
      const x = 528; const y = 342 + Math.abs(Math.sin(t * 3.5)) * -4;
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, 352, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2be63'; ctx.beginPath(); ctx.ellipse(x, y, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x - 10, y - 10, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b97b2c'; ctx.beginPath(); ctx.ellipse(x - 18, y - 10, 4, 8, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b1a24'; ctx.beginPath(); ctx.arc(x - 13, y - 11, 2, 0, Math.PI * 2); ctx.arc(x - 6, y - 11, 2, 0, Math.PI * 2); ctx.fill();
    } else if (companionId === 'comp_owl') {
      const x = 398; const y = 248 + Math.sin(t * 2.4) * 7;
      ctx.fillStyle = '#f7fbff'; ctx.beginPath(); ctx.ellipse(x, y, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d4e2f5'; ctx.beginPath(); ctx.ellipse(x - 12, y + 2, 5, 9, 0.4, 0, Math.PI * 2); ctx.ellipse(x + 12, y + 2, 5, 9, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5b841'; ctx.beginPath(); ctx.moveTo(x - 3, y - 1); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x, y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1d2238'; ctx.beginPath(); ctx.arc(x - 4.5, y - 5, 2.3, 0, Math.PI * 2); ctx.arc(x + 4.5, y - 5, 2.3, 0, Math.PI * 2); ctx.fill();
    } else if (companionId === 'comp_dragon') {
      const x = 532; const y = 278 + Math.sin(t * 3.1) * 8;
      ctx.fillStyle = '#73e2b2'; ctx.beginPath(); ctx.ellipse(x, y, 15, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x - 11, y - 8, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd670'; ctx.beginPath(); ctx.moveTo(x + 2, y - 6); ctx.lineTo(x + 18, y - 18 + Math.sin(t * 10) * 5); ctx.lineTo(x + 12, y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a2433'; ctx.beginPath(); ctx.arc(x - 14, y - 9, 2, 0, Math.PI * 2); ctx.fill();
    } else if (companionId === 'comp_butterfly') {
      const x = 496 + Math.cos(t * 2.1) * 26; const y = 266 + Math.sin(t * 3.2) * 14;
      const flap = 0.55 + 0.45 * Math.abs(Math.sin(t * 11));
      ctx.fillStyle = '#7cd7ff'; ctx.beginPath(); ctx.ellipse(x - 7, y, 9 * flap, 7, -0.3, 0, Math.PI * 2); ctx.ellipse(x + 7, y, 9 * flap, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawPet(ctx, pet, t, bounceOffset, chewTimer) {
  const chubRatio = clamp(pet.chubbiness ?? 28, 0, 100, 28) / 100;
  const bodyRx = 27 + chubRatio * 18;   // 27 (Zwinny) -> 45 (Pulchniutki Pączuś!)
  const bodyRy = 25 + chubRatio * 8;    // 25 -> 33
  const headRx = 29 + chubRatio * 8;    // 29 -> 37 (pucołowate policzki!)
  const headRy = 25 + chubRatio * 3;
  const sleeping = Boolean(pet.isSleeping);
  const breathe = Math.sin(t * (sleeping ? 1.5 : 2.6)) * (sleeping ? 2.8 : 2.0);
  const wobble = chubRatio >= 0.65 && !sleeping ? Math.sin(t * 3.1) * 0.045 : 0;

  const cx = PET_CX;
  const cy = PET_BASE_Y - bounceOffset + breathe * 0.55;
  const headY = cy - 26 - (chubRatio * 2);
  const pal = FUR_PALETTES[pet.furColor] || FUR_PALETTES.cream;
  const eq = pet.equipped || {};

  ctx.save();
  try {
    // 1) Aura magiczna
    if (eq.aura) {
      const auraGrad = ctx.createRadialGradient(cx, cy - 12, 16, cx, cy - 12, 74 + chubRatio * 12);
      const aCol = eq.aura === 'aura_rainbow' ? 'rgba(130,225,255,0.34)' : (eq.aura === 'aura_hearts' ? 'rgba(255,132,188,0.34)' : 'rgba(255,222,122,0.36)');
      auraGrad.addColorStop(0, aCol); auraGrad.addColorStop(1, 'rgba(255,222,122,0)');
      ctx.fillStyle = auraGrad; ctx.beginPath(); ctx.arc(cx, cy - 12, 74 + chubRatio * 12, 0, Math.PI * 2); ctx.fill();
    }

    // 2) Cień kontaktowy na trawie
    ctx.fillStyle = 'rgba(10,20,25,0.30)';
    ctx.beginPath(); ctx.ellipse(cx, 355, Math.max(24, bodyRx + 12 - bounceOffset * 0.35), 10, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(cx, cy + 16);
    ctx.rotate(wobble);
    ctx.translate(-cx, -(cy + 16));

    // 3) Skrzydła
    if (eq.wings) {
      const wFlap = sleeping ? 0 : Math.sin(t * 4.5) * 6;
      ctx.fillStyle = eq.wings === 'wings_angel' ? 'rgba(255,252,245,0.88)' : (eq.wings === 'wings_crystal' ? 'rgba(148,236,255,0.78)' : 'rgba(255,190,235,0.78)');
      ctx.beginPath(); ctx.ellipse(cx - bodyRx - 10, cy - 14 + wFlap, 26, 15, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + bodyRx + 10, cy - 14 + wFlap, 26, 15, 0.45, 0, Math.PI * 2); ctx.fill();
    }

    // 4) Ogonek
    ctx.strokeStyle = pal.dark; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + bodyRx - 4, cy + 10); ctx.quadraticCurveTo(cx + bodyRx + 22, cy + 2 + Math.sin(t * (sleeping ? 1.2 : 3.8)) * 8, cx + bodyRx + 18, cy - 16); ctx.stroke();

    // 5) Puszyste ciałko 3D (skalowane wg Pulchności!)
    const bodyG = ctx.createRadialGradient(cx - 10, cy - 4, 6, cx, cy + 6, bodyRx + 6);
    bodyG.addColorStop(0, pal.light); bodyG.addColorStop(0.65, pal.main); bodyG.addColorStop(1, pal.dark);
    ctx.fillStyle = bodyG; ctx.beginPath(); ctx.ellipse(cx, cy + 5, bodyRx, bodyRy, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.light; ctx.beginPath(); ctx.ellipse(cx, cy + 9, bodyRx * 0.62, bodyRy * 0.62, 0, 0, Math.PI * 2); ctx.fill();

    // 6) Uszka
    if (pet.species === 'bunny') {
      [-15, 15].forEach((dx) => {
        ctx.fillStyle = pal.main; ctx.beginPath(); ctx.ellipse(cx + dx, headY - 34, 9, 24, dx < 0 ? -0.15 : 0.15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.ear; ctx.beginPath(); ctx.ellipse(cx + dx, headY - 33, 4.5, 15, dx < 0 ? -0.15 : 0.15, 0, Math.PI * 2); ctx.fill();
      });
    } else if (pet.species === 'dragon') {
      [-16, 16].forEach((dx) => {
        ctx.fillStyle = '#f5cb69'; ctx.beginPath(); ctx.moveTo(cx + dx - 5, headY - 18); ctx.lineTo(cx + dx + (dx < 0 ? -6 : 6), headY - 36); ctx.lineTo(cx + dx + 5, headY - 18); ctx.closePath(); ctx.fill();
      });
    } else {
      const earH = pet.species === 'fox' ? 38 : 32;
      [-1, 1].forEach((s) => {
        ctx.fillStyle = pal.main; ctx.beginPath(); ctx.moveTo(cx + s * 8, headY - 16); ctx.lineTo(cx + s * 28, headY - earH); ctx.lineTo(cx + s * 28, headY - 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = pal.ear; ctx.beginPath(); ctx.moveTo(cx + s * 13, headY - 15); ctx.lineTo(cx + s * 24, headY - earH + 9); ctx.lineTo(cx + s * 24, headY - 8); ctx.closePath(); ctx.fill();
      });
    }

    // 7) Głowa 3D (urocze pucołowate policzki przy większej pulchności!)
    const headG = ctx.createRadialGradient(cx - 10, headY - 10, 6, cx, headY, headRx + 4);
    headG.addColorStop(0, pal.light); headG.addColorStop(0.68, pal.main); headG.addColorStop(1, pal.dark);
    ctx.fillStyle = headG; ctx.beginPath(); ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2); ctx.fill();

    // 8) Plamki błotka (gdy brudny / po przygodach!)
    const dirtCount = Math.round(clamp(pet.dirtSpots || 0, 0, 4, 0));
    for (let i = 0; i < dirtCount; i += 1) {
      const [dx, dy, dr] = DIRT_OFFSETS[i];
      ctx.fillStyle = 'rgba(112,78,52,0.72)';
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, dr, dr * 0.72, i * 0.5, 0, Math.PI * 2); ctx.fill();
    }

    // 9) Oczka (zamknięte gdy śpi lub mruga, ziewa/uśmiecha się!)
    const blink = sleeping || (t % 4.6) > 4.44;
    const tired = !sleeping && (pet.energy ?? 90) < 42;
    [-11, 11].forEach((dx) => {
      if (blink) {
        ctx.strokeStyle = '#241c2e'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(cx + dx, headY - 1, 5, 0.2, Math.PI - 0.2); ctx.stroke();
      } else {
        ctx.fillStyle = '#1d1729'; ctx.beginPath(); ctx.ellipse(cx + dx, headY - 2, 5.2, tired ? 3.8 : 6.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx + dx - 1.8, headY - (tired ? 3.2 : 4.2), 2.1, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Rumieńce, nosek i buźka (chrupanie podczas jedzenia!)
    ctx.fillStyle = 'rgba(255,140,168,0.44)';
    ctx.beginPath(); ctx.ellipse(cx - 18 - chubRatio * 4, headY + 5, 5.5 + chubRatio * 2, 3.4, 0, 0, Math.PI * 2); ctx.ellipse(cx + 18 + chubRatio * 4, headY + 5, 5.5 + chubRatio * 2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e07a94'; ctx.beginPath(); ctx.arc(cx, headY + 3, 2.8, 0, Math.PI * 2); ctx.fill();

    if (chewTimer > 0) {
      const mR = 4 + Math.abs(Math.sin(t * 22)) * 3.5;
      ctx.fillStyle = '#8d3b54'; ctx.beginPath(); ctx.ellipse(cx, headY + 9, mR + 1, mR, 0, 0, Math.PI * 2); ctx.fill();
    } else if ((pet.hunger ?? 82) < 48 && !sleeping) {
      ctx.strokeStyle = '#47303f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, headY + 12, 4.5, Math.PI + 0.3, Math.PI * 2 - 0.3); ctx.stroke();
    } else {
      ctx.strokeStyle = '#47303f'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx - 3.5, headY + 6, 3.5, 0.1, Math.PI - 0.1); ctx.arc(cx + 3.5, headY + 6, 3.5, 0.1, Math.PI - 0.1); ctx.stroke();
    }

    // 10) Szlafmyca podczas snu ALBO czapka/korona ze Studia!
    if (sleeping) {
      ctx.fillStyle = '#5c6bc0';
      ctx.beginPath(); ctx.moveTo(cx - 24, headY - 18); ctx.quadraticCurveTo(cx + 2, headY - 56, cx + 34, headY - 22); ctx.lineTo(cx + 22, headY - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef2ff'; ctx.beginPath(); ctx.ellipse(cx, headY - 20, 26, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 34, headY - 20, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (eq.hat === 'hat_crown' || eq.hat === 'hat_tiara') {
      ctx.fillStyle = '#ffd562'; ctx.beginPath(); ctx.moveTo(cx - 14, headY - 23); ctx.lineTo(cx - 11, headY - 37); ctx.lineTo(cx - 4, headY - 28); ctx.lineTo(cx, headY - 40); ctx.lineTo(cx + 4, headY - 28); ctx.lineTo(cx + 11, headY - 37); ctx.lineTo(cx + 14, headY - 23); ctx.closePath(); ctx.fill();
    } else if (eq.hat === 'hat_sakura') {
      [-14, -5, 5, 14].forEach((dx, i) => { ctx.fillStyle = i % 2 === 0 ? '#ff9dc3' : '#ffd5e7'; ctx.beginPath(); ctx.arc(cx + dx, headY - 23 + Math.abs(dx) * 0.12, 5.2, 0, Math.PI * 2); ctx.fill(); });
    } else if (eq.hat === 'hat_headphones') {
      ctx.strokeStyle = '#47d7ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, headY - 4, headRx + 1, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = '#252b48'; ctx.beginPath(); ctx.roundRect(cx - headRx - 5, headY - 12, 9, 18, 4); ctx.roundRect(cx + headRx - 4, headY - 12, 9, 18, 4); ctx.fill();
    } else if (eq.hat === 'hat_wizard') {
      ctx.fillStyle = '#4d3b9e'; ctx.beginPath(); ctx.ellipse(cx, headY - 23, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 15, headY - 24); ctx.lineTo(cx + 3, headY - 56); ctx.lineTo(cx + 15, headY - 24); ctx.closePath(); ctx.fill();
    } else if (eq.hat === 'hat_bow') {
      ctx.fillStyle = '#ff6d9c'; ctx.beginPath(); ctx.ellipse(cx - 8, headY - 26, 9, 6, -0.25, 0, Math.PI * 2); ctx.ellipse(cx + 8, headY - 26, 9, 6, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd562'; ctx.beginPath(); ctx.arc(cx, headY - 26, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // 11) Przedmiot w łapce
    if (eq.hand === 'hand_wand') {
      ctx.strokeStyle = '#e5b869'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(cx - bodyRx + 2, cy + 6); ctx.lineTo(cx - bodyRx - 18, cy - 16); ctx.stroke();
      ctx.fillStyle = '#ffe57a'; ctx.beginPath(); ctx.arc(cx - bodyRx - 19, cy - 18, 7, 0, Math.PI * 2); ctx.fill();
    } else if (eq.hand === 'hand_sword') {
      ctx.strokeStyle = '#9fe9ff'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(cx - bodyRx + 2, cy + 6); ctx.lineTo(cx - bodyRx - 20, cy - 22); ctx.stroke();
    } else if (eq.hand === 'hand_balloon') {
      const by = cy - 48 + Math.sin(t * 3) * 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - bodyRx, cy + 4); ctx.lineTo(cx - bodyRx - 16, by + 12); ctx.stroke();
      ctx.fillStyle = '#ff85b3'; ctx.beginPath(); ctx.ellipse(cx - bodyRx - 16, by, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
    } else if (eq.hand === 'hand_lantern') {
      ctx.fillStyle = 'rgba(255,222,120,0.35)'; ctx.beginPath(); ctx.arc(cx - bodyRx - 10, cy + 4, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe588'; ctx.beginPath(); ctx.roundRect(cx - bodyRx - 15, cy - 3, 10, 13, 3); ctx.fill();
    }
  } finally { ctx.restore(); }
}

function drawBall(ctx, ball) {
  ctx.save();
  try {
    ctx.fillStyle = 'rgba(10,20,25,0.28)';
    ctx.beginPath(); ctx.ellipse(ball.x, 355, Math.max(10, 22 - (336 - ball.y) * 0.08), 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rot);
    ctx.fillStyle = '#ff85b3'; ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe57f'; ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#6ec6ff'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, ball.r, -Math.PI * 0.5, 0.2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, ball.r - 1, 0, Math.PI * 2); ctx.stroke();
  } finally { ctx.restore(); }
}

export function mountWorldScene(canvas, opts = {}) {
  const { getPetState, getRoom, getBathTool, onPetTap, onBallBounce, onSoapAdd, onBathClean } = opts;
  if (!canvas) return { triggerCelebration: () => {}, startShower: () => {}, resetFoam: () => {}, getFoamCount: () => 0, destroy: () => {} };
  canvas.width = WORLD_W; canvas.height = WORLD_H;
  const ctx = canvas.getContext('2d');

  let rafId = null; let lastRaw = performance.now(); let t = 0;
  let bounceVel = 0; let bounceY = 0; let chewTimer = 0; let showerTimer = 0; let zzzTimer = 0;
  let dragging = false; let destroyed = false;
  const sparks = [];
  const foam = []; // [{ x, y, r }]
  const drops = [];
  const ball = { x: 582, y: 336, vx: 0, vy: 0, r: 21, rot: 0 };

  function toWorldPos(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: PET_CX, y: PET_BASE_Y };
    return { x: ((e.clientX - rect.left) / rect.width) * WORLD_W, y: ((e.clientY - rect.top) / rect.height) * WORLD_H };
  }

  function triggerCelebration(kind = 'pet', customIco = null) {
    bounceVel = kind === 'levelup' ? 210 : (kind === 'clean' ? 180 : 145);
    if (kind === 'feed') chewTimer = 0.72;
    const count = kind === 'levelup' ? 12 : (kind === 'clean' ? 10 : 6);
    const ico = customIco || (kind === 'feed' ? '🍓' : (kind === 'clean' ? '✨' : (kind === 'levelup' ? '⭐' : '💛')));
    for (let i = 0; i < count; i += 1) {
      sparks.push({ x: PET_CX + (Math.random() - 0.5) * 76, y: 292 + (Math.random() - 0.5) * 34, vy: -34 - Math.random() * 34, life: 1.15 + Math.random() * 0.45, maxLife: 1.5, icon: ico });
    }
  }

  function addSoapAt(x, y) {
    if (Math.hypot(x - PET_CX, y - 310) > 84) return;
    if (foam.length >= 28) return;
    foam.push({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 18, r: 10 + Math.random() * 10 });
    onSoapAdd?.(foam.length);
  }

  function startShower() {
    showerTimer = 1.6;
    for (let i = 0; i < 18; i += 1) {
      drops.push({ x: PET_CX - 64 + Math.random() * 128, y: 150 + Math.random() * 120, vy: 280 + Math.random() * 120 });
    }
  }

  function bounceMeadowBall(px) {
    ball.vy = -340;
    ball.vx = px < ball.x ? 135 : -135;
    bounceVel = 130;
    sparks.push({ x: ball.x, y: ball.y - 20, vy: -42, life: 0.9, maxLife: 0.9, icon: '⚽' });
    onBallBounce?.();
  }

  function onPointerDown(e) {
    dragging = true;
    const p = toWorldPos(e);
    const room = getRoom?.() || 'home';

    if (room === 'bath') {
      const tool = getBathTool?.() || 'sponge';
      if (tool === 'shower') startShower();
      else addSoapAt(p.x, p.y);
      return;
    }

    if (room === 'play' && Math.hypot(p.x - ball.x, p.y - ball.y) <= ball.r + 24) {
      bounceMeadowBall(p.x);
      return;
    }

    if (Math.hypot(p.x - PET_CX, p.y - 314) <= 78) {
      triggerCelebration('pet');
      onPetTap?.();
    }
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const room = getRoom?.() || 'home';
    if (room !== 'bath') return;
    const p = toWorldPos(e);
    if ((getBathTool?.() || 'sponge') === 'sponge') addSoapAt(p.x, p.y);
    else if (showerTimer < 0.6) startShower();
  }

  function onPointerUp() { dragging = false; }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function tick(now) {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.04, Math.max(0, (now - lastRaw) / 1000));
    lastRaw = now;
    if (document.hidden) return;

    t += dt;
    if (chewTimer > 0) chewTimer = Math.max(0, chewTimer - dt);
    if (bounceY > 0 || bounceVel > 0) {
      bounceY += bounceVel * dt; bounceVel -= 560 * dt;
      if (bounceY < 0) { bounceY = 0; bounceVel = 0; }
    }

    const pet = getPetState?.() || { species: 'cat', furColor: 'cream', dayTimeTheme: 'sunset', houseLevel: 1, chubbiness: 28, dirtSpots: 0, isSleeping: false, equipped: { garden: [] } };
    const room = getRoom?.() || 'home';
    const gardenList = Array.isArray(pet.equipped?.garden) ? pet.equipped.garden : [];

    // Fizyka piłeczki w pokoju Zabawy
    if (room === 'play') {
      ball.vy += 860 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.rot += ball.vx * dt * 0.04;
      if (ball.y > 336) { ball.y = 336; ball.vy = Math.abs(ball.vy) > 65 ? -Math.abs(ball.vy) * 0.56 : 0; ball.vx *= 0.86; }
      if (ball.x < 320) { ball.x = 320; ball.vx = Math.abs(ball.vx); }
      if (ball.x > 640) { ball.x = 640; ball.vx = -Math.abs(ball.vx); }
    }

    // Prysznic spłukujący pianę i błotko!
    if (showerTimer > 0) {
      showerTimer -= dt;
      for (let i = drops.length - 1; i >= 0; i -= 1) {
        drops[i].y += drops[i].vy * dt;
        if (drops[i].y > 365) { drops[i].y = 160; drops[i].x = PET_CX - 64 + Math.random() * 128; }
      }
      if (foam.length > 0 && Math.random() < dt * 16) foam.pop();
      if (showerTimer <= 0) {
        drops.length = 0;
        foam.length = 0;
        triggerCelebration('clean');
        onBathClean?.();
      }
    }

    // Pływające Zzz podczas snu
    if (pet.isSleeping) {
      zzzTimer -= dt;
      if (zzzTimer <= 0) {
        zzzTimer = 1.05;
        sparks.push({ x: PET_CX + 26, y: 268, vy: -26, life: 1.8, maxLife: 1.8, icon: '💤' });
      }
    }

    // Rysowanie sceny
    const themeKey = pet.isSleeping ? 'night' : (pet.dayTimeTheme || 'sunset');
    drawSkyAndAtmosphere(ctx, themeKey, t);
    drawMountainsAndOcean(ctx, themeKey, t);
    drawIslandAndWaterfall(ctx, themeKey, t, gardenList);
    drawResidence(ctx, pet.houseLevel, themeKey);
    drawGardenDecor(ctx, gardenList, t);
    drawCompanion(ctx, pet.equipped?.companion, t);
    drawPet(ctx, pet, t, bounceY, chewTimer);

    if (room === 'play') drawBall(ctx, ball);

    // Piana z gąbki (Łazienka)
    if (foam.length > 0) {
      ctx.save();
      try {
        for (let i = 0; i < foam.length; i += 1) {
          const b = foam[i];
          ctx.fillStyle = 'rgba(244,250,255,0.88)';
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.28, 0, Math.PI * 2); ctx.fill();
        }
      } finally { ctx.restore(); }
    }

    // Strumienie wody (Prysznic)
    if (showerTimer > 0) {
      ctx.save();
      try {
        ctx.strokeStyle = 'rgba(138,220,255,0.82)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < drops.length; i += 1) {
          const d = drops[i];
          ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + 18); ctx.stroke();
        }
      } finally { ctx.restore(); }
    }

    // Delikatne przyciemnienie nocne podczas snu w sypialni
    if (pet.isSleeping) {
      ctx.fillStyle = 'rgba(8,12,34,0.40)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Pływające iskierki / okruszki / Zzz
    ctx.save();
    try {
      ctx.font = '20px system-ui, sans-serif'; ctx.textAlign = 'center';
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i]; sp.y += sp.vy * dt; sp.life -= dt;
        if (sp.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1, 0);
        ctx.fillText(sp.icon, sp.x, sp.y);
      }
    } finally { ctx.restore(); }
  }

  rafId = window.requestAnimationFrame(tick);

  return {
    triggerCelebration,
    startShower,
    resetFoam: () => { foam.length = 0; },
    getFoamCount: () => foam.length,
    destroy() {
      destroyed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    }
  };
}
