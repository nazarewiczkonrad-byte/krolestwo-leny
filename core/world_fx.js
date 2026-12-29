/**
 * Królestwo Leny v7.2 — Efekty Świata Pou: Sztuczki, Ogródek, Mebelki, Pogoda i Okularki Towarzysza
 * Krok 13.3a | Czysty moduł pomocniczy dla core/world.js (3 warianty optyczne)
 */

import { clamp } from './storage.js';
import { drawStar, drawCircle } from './optics.js';

const PLANT_COLORS = Object.freeze({
  star_rose: '#ff7eb6',
  crystal_lotus: '#72e6ff',
  rainbow_sunflower: '#ffd859',
  space_cactus: '#b894ff'
});

export function computeTrickPose(trick, t) {
  if (!trick || trick.life <= 0) return { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, wink: false, juggle: false, p: 0 };
  const p = clamp(1 - trick.life / trick.dur, 0, 1, 0);
  if (trick.id === 'spin') {
    return { dx: 0, dy: Math.sin(p * Math.PI) * 34, rot: p * Math.PI * 2, sx: 1, sy: 1, wink: false, juggle: false, p };
  }
  if (trick.id === 'flip') {
    const hop = Math.abs(Math.sin(p * Math.PI * 2));
    return { dx: 0, dy: hop * 44, rot: p * Math.PI * 2, sx: 1 + (1 - hop) * 0.08, sy: 1 - (1 - hop) * 0.06, wink: false, juggle: false, p };
  }
  if (trick.id === 'dance') {
    const sw = Math.sin(p * Math.PI * 4);
    return { dx: sw * 22, dy: Math.abs(sw) * 16, rot: sw * 0.16, sx: 1.04, sy: 0.96, wink: false, juggle: false, p };
  }
  if (trick.id === 'wink_heart') {
    return { dx: 0, dy: Math.sin(p * Math.PI) * 14, rot: Math.sin(p * Math.PI * 2) * 0.1, sx: 1.06, sy: 0.95, wink: true, juggle: false, p };
  }
  return { dx: 0, dy: Math.abs(Math.sin(t * 7)) * 10, rot: 0, sx: 1, sy: 1, wink: false, juggle: true, p };
}

export function drawJuggleStars(ctx, cx, mouthY, S, t, anaglyphCol = null) {
  ctx.save();
  try {
    for (let i = 0; i < 3; i += 1) {
      const ang = t * 5.2 + (Math.PI * 2 * i) / 3;
      const sx = cx + Math.cos(ang) * 44 * S;
      const sy = mouthY - 32 * S + Math.sin(ang) * 26 * S;
      drawStar(ctx, sx, sy, 9 * clamp(S * 0.7, 0.9, 1.5, 1), anaglyphCol ? anaglyphCol.target : '#ffe066', anaglyphCol ? anaglyphCol.anchorStrong : '#fff', 5, 1.8, ang);
    }
  } finally { ctx.restore(); }
}

export function drawCompanionGlasses(ctx, x, y, scale, glassesMode, anaglyphCol = null) {
  if (glassesMode !== 'dichoptic' && glassesMode !== 'patch') return;
  ctx.save();
  try {
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = anaglyphCol ? anaglyphCol.anchorStrong : '#f5f1e6';
    ctx.lineWidth = 1.6;
    if (glassesMode === 'dichoptic') {
      ctx.fillStyle = anaglyphCol ? anaglyphCol.target : 'rgba(33,196,109,0.75)';
      ctx.beginPath(); ctx.roundRect(-9, -3.5, 7.5, 6, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = anaglyphCol ? anaglyphCol.obstacle : 'rgba(229,72,77,0.75)';
      ctx.beginPath(); ctx.roundRect(1.5, -3.5, 7.5, 6, 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(130,195,255,0.28)';
      ctx.beginPath(); ctx.roundRect(-9, -3.5, 7.5, 6, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eef2f7';
      ctx.beginPath(); ctx.roundRect(1.5, -3.5, 7.5, 6, 2); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-1.5, -0.5); ctx.lineTo(1.5, -0.5); ctx.stroke();
  } finally { ctx.restore(); }
}

export function drawGardenPlant(ctx, x, y, plant, t, anaglyphCol = null, isPatch = false) {
  const stage = Math.round(clamp(plant?.stage, 0, 3, 0));
  const species = plant?.species || 'star_rose';
  const flowerCol = anaglyphCol ? anaglyphCol.obstacle : (PLANT_COLORS[species] || '#ff7eb6');
  const leafCol = anaglyphCol ? anaglyphCol.target : '#5ee08e';
  const potCol = anaglyphCol ? anaglyphCol.anchorStrong : '#cf7848';
  const sway = Math.sin(t * 2.2) * (stage >= 2 ? 3 : 1.2);

  ctx.save();
  try {
    ctx.translate(x, y);
    // Doniczka
    ctx.fillStyle = potCol;
    ctx.strokeStyle = isPatch ? '#161b2a' : (anaglyphCol ? anaglyphCol.anchorSoft : '#8c4926');
    ctx.lineWidth = isPatch ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(-15, -18); ctx.lineTo(15, -18); ctx.lineTo(11, 4); ctx.lineTo(-11, 4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillRect(-17, -23, 34, 6);
    ctx.strokeRect(-17, -23, 34, 6);

    // Łodyga & listki wg stadium 0..3
    ctx.strokeStyle = leafCol; ctx.fillStyle = leafCol; ctx.lineCap = 'round';
    if (stage === 0) {
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -23); ctx.quadraticCurveTo(3, -32, 6 + sway, -34); ctx.stroke();
    } else if (stage >= 1) {
      const h = stage === 1 ? 22 : (stage === 2 ? 34 : 44);
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(0, -23); ctx.quadraticCurveTo(sway * 0.5, -23 - h * 0.5, sway, -23 - h); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-8 + sway * 0.3, -33, 8, 4.2, -0.45, 0, Math.PI * 2); ctx.ellipse(8 + sway * 0.3, -37, 8, 4.2, 0.45, 0, Math.PI * 2); ctx.fill();
      if (stage === 2) {
        drawCircle(ctx, sway, -23 - h - 4, 7.5, flowerCol, isPatch ? '#161b2a' : null, 2);
      } else if (stage >= 3) {
        const fy = -23 - h - 5;
        for (let i = 0; i < 6; i += 1) {
          const a = (Math.PI * 2 * i) / 6 + t * 0.4;
          drawCircle(ctx, sway + Math.cos(a) * 8, fy + Math.sin(a) * 8, 6.2, flowerCol, null);
        }
        drawCircle(ctx, sway, fy, 5.5, anaglyphCol ? anaglyphCol.target : '#ffe56b', null);
      }
    }

    if ((plant?.waterDrops || 0) > 0 && !anaglyphCol) {
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💧', 18, -38 + Math.sin(t * 4) * 3);
    }
  } finally { ctx.restore(); }
}

export function drawRoomDecorItem(ctx, id, x, y, anaglyphCol = null, isPatch = false) {
  ctx.save();
  try {
    ctx.translate(x, y);
    const main = anaglyphCol ? anaglyphCol.obstacle : null;
    const acc = anaglyphCol ? anaglyphCol.target : null;
    const rim = anaglyphCol ? anaglyphCol.anchorStrong : (isPatch ? '#161b2a' : '#fff');

    if (id === 'decor_pillow') {
      ctx.fillStyle = main || '#ff8cc6'; ctx.strokeStyle = rim; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-20, -11, 40, 22, 9); ctx.fill(); ctx.stroke();
      drawStar(ctx, 0, 0, 6, acc || '#ffe885', null);
    } else if (id === 'decor_bear') {
      ctx.fillStyle = main || '#c98856';
      drawCircle(ctx, -9, -14, 5, main || '#c98856', null);
      drawCircle(ctx, 9, -14, 5, main || '#c98856', null);
      drawCircle(ctx, 0, -5, 11, main || '#c98856', rim, 1.5);
      drawCircle(ctx, 0, 10, 12, main || '#c98856', rim, 1.5);
    } else if (id === 'decor_lamp') {
      ctx.fillStyle = acc || '#ffd966';
      ctx.beginPath(); ctx.roundRect(-10, -18, 20, 24, 5); ctx.fill();
      ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.strokeRect(-10, -18, 20, 24);
      ctx.fillRect(-3, 6, 6, 8);
    } else if (id === 'decor_shelf') {
      ctx.fillStyle = main || '#8f5a38';
      ctx.fillRect(-26, 2, 52, 7);
      ctx.fillStyle = acc || '#68d3ff'; ctx.fillRect(-18, -12, 9, 14);
      ctx.fillStyle = main || '#ff8ab4'; ctx.fillRect(-6, -15, 9, 17);
      drawStar(ctx, 14, -7, 7, acc || '#ffe066', null);
    } else if (id === 'decor_poster') {
      ctx.fillStyle = anaglyphCol ? anaglyphCol.bg : '#27315e';
      ctx.strokeStyle = rim; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-18, -22, 36, 44, 5); ctx.fill(); ctx.stroke();
      drawStar(ctx, 0, -2, 11, acc || '#ffe066', null);
    } else {
      drawCircle(ctx, 0, -10, 11, acc || '#6be095', rim, 1.5);
      ctx.fillStyle = main || '#c87346';
      ctx.fillRect(-8, -1, 16, 13);
    }
  } finally { ctx.restore(); }
}

export function drawWeatherEffects(ctx, L, room, themeKey, t, particles, rainbowAlpha, isAnaglyph) {
  if (isAnaglyph) return;
  ctx.save();
  try {
    if (rainbowAlpha > 0 && (room === 'bath' || room === 'play')) {
      ctx.globalAlpha = clamp(rainbowAlpha * 0.45, 0, 0.45, 0);
      ['#ff7a96', '#ffd26a', '#75e8a6', '#72c8ff'].forEach((c, idx) => {
        ctx.strokeStyle = c; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(L.cx, L.floorY - 24, Math.min(L.W * 0.42, 220) - idx * 8, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    if (room === 'play') {
      const isNight = themeKey === 'night';
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (isNight) {
          ctx.globalAlpha = 0.45 + 0.45 * Math.sin(t * 4 + i);
          ctx.fillStyle = '#ffe97d';
          ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = '#ffb5d2';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, 4.2, 2.4, t + i, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  } finally { ctx.restore(); }
}

export function drawShootingStar(ctx, star, anaglyphCol = null) {
  if (!star) return;
  ctx.save();
  try {
    if (!anaglyphCol) {
      ctx.strokeStyle = 'rgba(255,235,140,0.65)';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(star.x, star.y); ctx.lineTo(star.x - star.vx * 0.25, star.y - star.vy * 0.25); ctx.stroke();
    }
    drawStar(ctx, star.x, star.y, 15, anaglyphCol ? anaglyphCol.target : '#ffe56b', anaglyphCol ? anaglyphCol.anchorStrong : '#fff', 5, 2, star.x * 0.04);
  } finally { ctx.restore(); }
}
