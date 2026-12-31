/**
 * Królestwo Leny v18.2 — Silnik Sprite'ów HD (assets/ui/)
 * Auto-wycinanie tła #E5E7EB + wewnętrznych otworów (np. uszy pucharka i pałąk kłódki!) + auto-crop
 * + cięcie Boostera na pasek/korpus + dynamiczne barwienie starr_drop.png na 5 klejnotów!
 */

export const UI_SPRITES = Object.freeze({
  packBooster:      './assets/ui/pack_booster.png',
  starrDrop:        './assets/ui/starr_drop.png',
  chaosDrop:        './assets/ui/chaos_drop.png',
  icoCoin:          './assets/ui/ico_coin.png',
  icoGem:           './assets/ui/ico_gem.png',
  icoPower:         './assets/ui/ico_power.png',
  icoTrophy:        './assets/ui/ico_trophy.png',
  icoShop:          './assets/ui/ico_shop.png',
  icoBrawlers:      './assets/ui/ico_brawlers.png',
  icoPokecard:      './assets/ui/ico_pokecard.png',
  icoTrick:         './assets/ui/ico_trick.png',
  icoLock:          './assets/ui/ico_lock.png',
  icoPass:          './assets/ui/ico_pass.png',
  icoFlame:         './assets/ui/ico_flame.png',
  icoQuests:        './assets/ui/ico_quests.png',
  icoGlassesRg:     './assets/ui/ico_glasses_rg.png',
  icoGlassesPatch:  './assets/ui/ico_glasses_patch.png',
  icoGlassesNormal: './assets/ui/ico_glasses_normal.png'
});

const HOLE_REMOVAL_KEYS = new Set([
  'icoTrophy', './assets/ui/ico_trophy.png',
  'icoLock',   './assets/ui/ico_lock.png'
]);

const rawCache = new Map();
const splitCache = new Map();
const tintCache = new Map();

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function rgbToHsl(r, g, b) {
  const rn = r / 255; const gn = g / 255; const bn = b / 255;
  const max = Math.max(rn, gn, bn); const min = Math.min(rn, gn, bn);
  let h = 0; let s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return [h * 360, s, l];
}

function hslToRgb(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s <= 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue(hn + 1 / 3) * 255),
    Math.round(hue(hn) * 255),
    Math.round(hue(hn - 1 / 3) * 255)
  ];
}

function removeBgAndCrop(img, maxDim = 960, { removeHoles = false } = {}) {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  let imgData;
  try { imgData = ctx.getImageData(0, 0, w, h); }
  catch { return { canvas: cv, url: img.src, w, h }; }

  const d = imgData.data;
  const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
  let transp = 0; let bgR = 0; let bgG = 0; let bgB = 0;
  for (let i = 0; i < corners.length; i += 1) {
    const o = corners[i] * 4;
    if (d[o + 3] < 245) transp += 1;
    bgR += d[o]; bgG += d[o + 1]; bgB += d[o + 2];
  }

  if (transp < 2) {
    bgR = Math.round(bgR / 4); bgG = Math.round(bgG / 4); bgB = Math.round(bgB / 4);
    const bgLum = (bgR + bgG + bgB) / 3;
    const bgSat = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
    if (bgLum >= 180 && bgSat <= 38) {
      const isBg = (idx) => {
        const o = idx * 4;
        if (d[o + 3] < 20) return true;
        const r = d[o]; const g = d[o + 1]; const b = d[o + 2];
        const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        return diff <= 54 && sat <= 34;
      };
      const total = w * h;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0; let tail = 0;
      const push = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (visited[idx] || !isBg(idx)) return;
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

      // Wewnętrzne zamknięte dziury tła (np. między uszami Pucharka i pod pałąkiem Kłódki!)
      if (removeHoles) {
        for (let idx = 0; idx < total; idx += 1) {
          if (visited[idx]) continue;
          const o = idx * 4;
          const r = d[o]; const g = d[o + 1]; const b = d[o + 2];
          const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (diff <= 34 && sat <= 18) {
            visited[idx] = 1;
            d[o + 3] = 0;
          }
        }
      }

      // Miękkie anty-aliasingowe wygładzenie konturu
      for (let y = 1; y < h - 1; y += 1) {
        for (let x = 1; x < w - 1; x += 1) {
          const idx = y * w + x;
          if (visited[idx]) continue;
          if (!(visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w])) continue;
          const o = idx * 4;
          const diff = Math.abs(d[o] - bgR) + Math.abs(d[o + 1] - bgG) + Math.abs(d[o + 2] - bgB);
          const sat = Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]);
          if (diff < 96 && sat < 42) {
            const k = Math.max(0.08, Math.min(1, (diff - 30) / 66));
            d[o + 3] = Math.round(d[o + 3] * k);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Auto-crop do ciasnego bounding boxa (z 2px oddechem)
  let minX = w; let minY = h; let maxX = 0; let maxY = 0; let found = false;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (d[(y * w + x) * 4 + 3] > 22) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) return { canvas: cv, url: cv.toDataURL('image/png'), w, h };
  const pad = 2;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = Math.max(1, maxX - minX + 1);
  const ch = Math.max(1, maxY - minY + 1);
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  out.getContext('2d').drawImage(cv, minX, minY, cw, ch, 0, 0, cw, ch);
  return { canvas: out, url: out.toDataURL('image/png'), w: cw, h: ch };
}

export function loadCleanUiSprite(keyOrSrc, maxDim = 960) {
  const src = UI_SPRITES[keyOrSrc] || keyOrSrc;
  if (!src) return Promise.resolve(null);
  const removeHoles = HOLE_REMOVAL_KEYS.has(keyOrSrc) || HOLE_REMOVAL_KEYS.has(src);
  const cacheKey = `${src}@${maxDim}:${removeHoles ? 1 : 0}`;
  if (rawCache.has(cacheKey)) return rawCache.get(cacheKey);
  const p = loadImage(src).then((img) => (img ? removeBgAndCrop(img, maxDim, { removeHoles }) : null));
  rawCache.set(cacheKey, p);
  return p;
}

export function loadBoosterSplit(topRatio = 0.11) {
  const key = `split_${topRatio}`;
  if (splitCache.has(key)) return splitCache.get(key);
  const p = loadCleanUiSprite('packBooster', 900).then((sp) => {
    if (!sp || !sp.canvas) return null;
    const { canvas, w, h, url } = sp;
    const cutY = Math.max(12, Math.min(h - 24, Math.round(h * topRatio)));

    const topCv = document.createElement('canvas');
    topCv.width = w; topCv.height = cutY;
    topCv.getContext('2d').drawImage(canvas, 0, 0, w, cutY, 0, 0, w, cutY);

    const bodyCv = document.createElement('canvas');
    bodyCv.width = w; bodyCv.height = h - cutY;
    bodyCv.getContext('2d').drawImage(canvas, 0, cutY, w, h - cutY, 0, 0, w, h - cutY);

    return {
      fullUrl: url,
      topUrl: topCv.toDataURL('image/png'),
      bodyUrl: bodyCv.toDataURL('image/png'),
      w, h,
      topPct: (cutY / h) * 100,
      bodyPct: ((h - cutY) / h) * 100,
      aspect: w / h
    };
  });
  splitCache.set(key, p);
  return p;
}

const STAR_TIER_HUES = Object.freeze({
  rare:       { targetHue: 142, satBoost: 1.08, lumShift: -0.02 },
  super_rare: { targetHue: 199, satBoost: 1.14, lumShift: -0.01 },
  epic:       { targetHue: 278, satBoost: 1.10, lumShift: 0.01  },
  mythic:     { targetHue: 344, satBoost: 1.12, lumShift: -0.02 },
  legendary:  null
});

export function loadTintedStarDrop(tierId = 'legendary', maxDim = 640) {
  const cfg = STAR_TIER_HUES[tierId];
  const cacheKey = `${tierId}@${maxDim}`;
  if (tintCache.has(cacheKey)) return tintCache.get(cacheKey);

  const p = loadCleanUiSprite('starrDrop', maxDim).then((sp) => {
    if (!sp || !sp.canvas) return null;
    if (!cfg) return sp.url;

    const { canvas, w, h } = sp;
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0);
    let data;
    try { data = ctx.getImageData(0, 0, w, h); }
    catch { return sp.url; }

    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 24) continue;
      const [hue, sat, lum] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      if (hue >= 10 && hue <= 72 && sat >= 0.22 && lum >= 0.16 && lum <= 0.94) {
        const rel = (hue - 42) * 0.55;
        const nextHue = cfg.targetHue + rel;
        const nextSat = Math.max(0.28, Math.min(0.95, sat * cfg.satBoost));
        const nextLum = Math.max(0.16, Math.min(0.92, lum + cfg.lumShift));
        const [nr, ng, nb] = hslToRgb(nextHue, nextSat, nextLum);
        d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
      }
    }
    ctx.putImageData(data, 0, 0);
    return out.toDataURL('image/png');
  });
  tintCache.set(cacheKey, p);
  return p;
}

export function warmUiSprites() {
  loadBoosterSplit(0.11).catch(() => {});
  loadCleanUiSprite('chaosDrop', 640).catch(() => {});
  loadTintedStarDrop('legendary', 640).catch(() => {});
  [
    'icoCoin', 'icoGem', 'icoPower', 'icoTrophy',
    'icoShop', 'icoBrawlers', 'icoPokecard', 'icoTrick', 'icoLock',
    'icoPass', 'icoFlame', 'icoQuests',
    'icoGlassesRg', 'icoGlassesPatch', 'icoGlassesNormal'
  ].forEach((k) => loadCleanUiSprite(k, 256).catch(() => {}));
}