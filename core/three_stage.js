/**
 * Królestwo Leny v9.0 — Epicka 3D Arena Brawl Stars + Interaktywne Mebelki 3D & Biedronka w Ogródku
 * Krok 3 | Podświetlany Portal, Malowana Posadzka, Sylwetki Zamku, Klikalne Mebelki & Pyłki
 */

import { clamp } from './storage.js';
import { addToonOutline, disposeObject3D, getToonGradientMap } from './three_engine.js';

const ARENA_THEMES = Object.freeze({
  play_day:     { skyTop: '#1646c4', skyMid: '#2d7ff0', skyBot: '#6dc8ff', portalIn: '#fff9e6', portalMid: '#94ebff', portalOut: '#4287ff', ring: 0xffe047, floorA: '#3d5bd9', floorB: '#2a3fa8', star: '#ffd84d', sil: 0x1d358a },
  play_sunset:  { skyTop: '#1d1459', skyMid: '#562994', skyBot: '#b84688', portalIn: '#fff2fa', portalMid: '#ff9ce0', portalOut: '#6c5ce7', ring: 0xffcf4d, floorA: '#433591', floorB: '#2c2266', star: '#ffd84d', sil: 0x24195e },
  play_night:   { skyTop: '#080d30', skyMid: '#1a276e', skyBot: '#394ca8', portalIn: '#e6f7ff', portalMid: '#78bfff', portalOut: '#3c45ad', ring: 0x6ef0ff, floorA: '#283680', floorB: '#192259', star: '#7ae8ff', sil: 0x12194a },
  kitchen:      { skyTop: '#4f1e6b', skyMid: '#9c3e70', skyBot: '#f0945b', portalIn: '#fff9e0', portalMid: '#ffd080', portalOut: '#e85d8a', ring: 0xffd24d, floorA: '#8c5544', floorB: '#663a2e', star: '#ffe275', sil: 0x451c52 },
  bath:         { skyTop: '#0b3c70', skyMid: '#1a7ab8', skyBot: '#5be0f0', portalIn: '#f2ffff', portalMid: '#7ef5ff', portalOut: '#2499e0', ring: 0x5effea, floorA: '#2182b8', floorB: '#145a8a', star: '#9efaff', sil: 0x0e4473 },
  sleep_awake:  { skyTop: '#1b1a59', skyMid: '#433b96', skyBot: '#7d6ad4', portalIn: '#fff5ff', portalMid: '#c4a6ff', portalOut: '#5c4bc4', ring: 0xb58cff, floorA: '#3e3885', floorB: '#282361', star: '#ffe57a', sil: 0x1d1a52 },
  sleep_asleep: { skyTop: '#06081f', skyMid: '#141947', skyBot: '#272c6e', portalIn: '#8fa3ff', portalMid: '#3d478f', portalOut: '#1a1f4d', ring: 0x6c75c4, floorA: '#212659', floorB: '#15183d', star: '#8fa8ff', sil: 0x0c1030 }
});

const ROOM_ACCENTS = Object.freeze({ lavender: 0xb380ff, sakura: 0xff78b8, sky: 0x4fd2ff, mint: 0x4df0b5, royal: 0xffd447 });
const PLANT_HEX = Object.freeze({ star_rose: 0xff69b4, crystal_lotus: 0x5ce8ff, rainbow_sunflower: 0xffd53d, space_cactus: 0xb788ff });
const LAMP_CYCLE = Object.freeze([0xffe466, 0xff7ac6, 0x54e8ff, 0x6ef0a4]);

function markRole(obj, role) { obj.traverse((ch) => { if (!ch.userData?.isOutline) ch.userData.hitRole = role; }); }

function paintBackdrop(canvas, th) {
  const ctx = canvas.getContext('2d'); const w = canvas.width; const h = canvas.height;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, th.skyTop); g.addColorStop(0.48, th.skyMid); g.addColorStop(1, th.skyBot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const cx = w * 0.5; const cy = h * 0.52;
  const rad = ctx.createRadialGradient(cx, cy, 12, cx, cy, w * 0.45);
  rad.addColorStop(0, 'rgba(255,255,255,0.28)'); rad.addColorStop(0.5, 'rgba(255,255,255,0.08)'); rad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rad; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = 'rgba(255,255,255,0.055)';
  for (let i = 0; i < 14; i += 1) { const a = (Math.PI * 2 * i) / 14; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, w * 0.58, a, a + Math.PI / 14); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function paintPortalGlow(canvas, th) {
  const ctx = canvas.getContext('2d'); const w = canvas.width; const h = canvas.height;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.58, 12, w * 0.5, h * 0.5, w * 0.58);
  g.addColorStop(0, th.portalIn); g.addColorStop(0.52, th.portalMid); g.addColorStop(1, th.portalOut);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.24)'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.25, w * 0.28, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();
}

function paintArenaFloor(canvas, th, room) {
  const ctx = canvas.getContext('2d'); const s = canvas.width; const c = s * 0.5;
  const g = ctx.createRadialGradient(c, c, 20, c, c, c);
  g.addColorStop(0, th.floorA); g.addColorStop(0.75, th.floorB); g.addColorStop(1, '#141738');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 6;
  [c * 0.36, c * 0.62, c * 0.86].forEach((r) => { ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.stroke(); });
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 4;
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * 2 * i) / 12;
    ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * c * 0.36, c + Math.sin(a) * c * 0.36); ctx.lineTo(c + Math.cos(a) * c * 0.86, c + Math.sin(a) * c * 0.86); ctx.stroke();
  }
  ctx.save(); ctx.translate(c, c);
  ctx.fillStyle = room === 'bath' ? 'rgba(130,245,255,0.22)' : 'rgba(255,224,71,0.20)';
  ctx.strokeStyle = th.star; ctx.lineWidth = 5; ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? c * 0.28 : c * 0.13; const a = (Math.PI * i) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

function makeBallTexture(THREE) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const ctx = c.getContext('2d');
  const stripes = ['#ff5ca8', '#ffe44d', '#3dc2ff', '#ffffff', '#ff5ca8', '#5ef09b']; const sw = c.width / stripes.length;
  stripes.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(i * sw, 0, sw + 1, c.height); });
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, 16); ctx.fillRect(0, c.height - 16, c.width, 16);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function buildGardenMesh(THREE, toonMap) {
  const root = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.24, 16), new THREE.MeshToonMaterial({ color: 0xe37644, gradientMap: toonMap }));
  pot.position.y = 0.12; pot.castShadow = true; pot.add(addToonOutline(THREE, pot.geometry, 1.06));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.06, 16), new THREE.MeshToonMaterial({ color: 0xf5925b, gradientMap: toonMap }));
  rim.position.y = 0.24; rim.add(addToonOutline(THREE, rim.geometry, 1.06));
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), new THREE.MeshBasicMaterial({ color: 0x472d1c })); soil.position.y = 0.265;
  root.add(pot, rim, soil);

  const plantDyn = new THREE.Group(); plantDyn.position.y = 0.27; root.add(plantDyn);
  const waterBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 1), new THREE.MeshStandardMaterial({ color: 0x4ce8ff, emissive: 0x1696d6, emissiveIntensity: 0.65, roughness: 0.15 }));
  waterBadge.scale.set(0.75, 1.25, 0.75); waterBadge.position.set(0.20, 0.64, 0.08); root.add(waterBadge);

  // Ukryta Biedronka Skarbów na brzegu doniczki (+5 💎!)
  const ladybug = new THREE.Group(); ladybug.position.set(-0.20, 0.29, 0.14);
  const lbBody = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3355 }));
  lbBody.scale.set(1.0, 0.72, 1.15);
  const lbDot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe454 })); lbDot.position.set(0, 0.038, 0.02);
  ladybug.add(lbBody, lbDot); ladybug.visible = false;
  root.add(ladybug);

  let lastKey = '';
  const sync = (plant, showLadybug = false) => {
    const stage = Math.round(clamp(plant?.stage, 0, 3, 0)); const sp = plant?.species || 'star_rose';
    waterBadge.visible = (plant?.waterDrops || 0) > 0;
    ladybug.visible = showLadybug && stage >= 1;
    const key = `${sp}|${stage}`; if (key === lastKey) return; lastKey = key;
    disposeObject3D(plantDyn); plantDyn.clear();

    const leafMat = new THREE.MeshToonMaterial({ color: 0x49e682, gradientMap: toonMap });
    const flMat = new THREE.MeshToonMaterial({ color: PLANT_HEX[sp] || 0xff69b4, gradientMap: toonMap });
    const stemH = 0.14 + stage * 0.11;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, stemH, 10), leafMat); stem.position.y = stemH * 0.5; plantDyn.add(stem);
    if (stage >= 1) [-1, 1].forEach((s) => { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), leafMat); lf.scale.set(1.5, 0.35, 0.75); lf.position.set(s * 0.09, stemH * 0.55, 0); lf.rotation.z = s * 0.45; plantDyn.add(lf); });
    if (stage === 2) { const bud = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), flMat); bud.position.y = stemH + 0.05; bud.add(addToonOutline(THREE, bud.geometry, 1.08)); plantDyn.add(bud); }
    else if (stage >= 3) {
      const head = new THREE.Group(); head.position.y = stemH + 0.06;
      for (let i = 0; i < 6; i += 1) { const a = (Math.PI * 2 * i) / 6; const p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), flMat); p.scale.set(1.2, 0.7, 0.9); p.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.02); head.add(p); }
      const mid = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe45e })); mid.position.z = 0.04; head.add(mid); plantDyn.add(head);
    }
    markRole(root, 'plant');
    markRole(ladybug, 'garden_bonus');
  };
  markRole(root, 'plant'); markRole(ladybug, 'garden_bonus');
  return { root, plantDyn, waterBadge, ladybug, sync };
}

function buildDecorMesh(THREE, id, toonMap) {
  const g = new THREE.Group();
  const tm = (col) => new THREE.MeshToonMaterial({ color: col, gradientMap: toonMap });
  if (id === 'decor_pillow') {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), tm(0xff7ec2));
    p.scale.set(1.25, 0.55, 0.95); p.position.y = 0.12; p.add(addToonOutline(THREE, p.geometry, 1.06)); g.add(p);
  } else if (id === 'decor_bear') {
    const bm = tm(0xd48a50);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bm); body.position.y = 0.14; body.add(addToonOutline(THREE, body.geometry, 1.07));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bm); head.position.y = 0.30; head.add(addToonOutline(THREE, head.geometry, 1.07));
    g.add(body, head);
  } else if (id === 'decor_lamp') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.20, 12), tm(0x4d5a94)); base.position.y = 0.10;
    const shadeMat = new THREE.MeshBasicMaterial({ color: LAMP_CYCLE[0] });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.18, 14), shadeMat); shade.position.y = 0.27;
    g.userData.lampMat = shadeMat; g.userData.lampIdx = 0; g.add(base, shade);
  } else if (id === 'decor_shelf') {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.05, 0.16), tm(0x9e633c)); plank.position.y = 0.16;
    const trophy = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xffd84d })); trophy.position.y = 0.26;
    g.add(plank, trophy);
  } else if (id === 'decor_poster') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.04), tm(0x2d3b78)); frame.position.y = 0.24;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xffe059 })); star.position.set(0, 0.24, 0.04);
    g.add(frame, star);
  } else {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.15, 12), tm(0xd47646)); pot.position.y = 0.075;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 1), tm(0x55e68e)); bush.position.y = 0.22;
    g.add(pot, bush);
  }
  g.userData.decorId = id; g.userData.bounce = 0;
  markRole(g, id);
  return g;
}

function buildCompanionMesh(THREE, compId, toonMap) {
  const g = new THREE.Group(); const tm = (col) => new THREE.MeshToonMaterial({ color: col, gradientMap: toonMap });
  if (compId === 'comp_puppy') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), tm(0xf7c360)); b.scale.set(1.2, 0.9, 0.9); b.add(addToonOutline(THREE, b.geometry, 1.07));
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), tm(0xf7c360)); h.position.set(-0.12, 0.13, 0.04); h.add(addToonOutline(THREE, h.geometry, 1.07)); g.add(b, h);
  } else if (compId === 'comp_owl') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), tm(0xf5f9ff)); b.scale.set(0.95, 1.2, 0.9); b.add(addToonOutline(THREE, b.geometry, 1.07));
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 6), tm(0xffb742)); bk.rotation.x = Math.PI * 0.5; bk.position.set(0, 0.02, 0.15); g.add(b, bk);
  } else if (compId === 'comp_dragon') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), tm(0x52ebad)); b.scale.set(1.25, 0.85, 0.85); b.add(addToonOutline(THREE, b.geometry, 1.07));
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), tm(0x52ebad)); h.position.set(-0.14, 0.10, 0.04); g.add(b, h);
  } else if (compId === 'comp_butterfly') {
    const wMat = new THREE.MeshStandardMaterial({ color: 0x6ce0ff, emissive: 0x2688d4, emissiveIntensity: 0.45, roughness: 0.25 });
    const wL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), wMat); wL.scale.set(1.25, 0.9, 0.2); wL.position.x = -0.10;
    const wR = wL.clone(); wR.position.x = 0.10; g.add(wL, wR); g.userData.wings = [wL, wR];
  }
  return g;
}

export function createThreeStage(viewport) {
  const { THREE, scene, turntableGroup } = viewport;
  const toonMap = getToonGradientMap(THREE);

  const bgCanvas = document.createElement('canvas'); bgCanvas.width = 512; bgCanvas.height = 512;
  paintBackdrop(bgCanvas, ARENA_THEMES.play_sunset);
  const bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(32, 24, 18), new THREE.MeshBasicMaterial({ map: bgTex, side: THREE.BackSide, depthWrite: false, fog: false })));

  const portalGroup = new THREE.Group(); portalGroup.position.set(0, -0.05, -2.95);
  const portalFrameMat = new THREE.MeshToonMaterial({ color: 0x2c3478, gradientMap: toonMap });
  const pilGeo = new THREE.BoxGeometry(0.55, 2.75, 0.55);
  const pilL = new THREE.Mesh(pilGeo, portalFrameMat); pilL.position.set(-1.32, 1.35, 0); pilL.rotation.z = -0.06;
  const pilR = new THREE.Mesh(pilGeo, portalFrameMat); pilR.position.set(1.32, 1.35, 0); pilR.rotation.z = 0.06;
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.28, 8, 24, Math.PI), portalFrameMat); archRing.position.set(0, 2.18, 0);
  const portalCanvas = document.createElement('canvas'); portalCanvas.width = 256; portalCanvas.height = 384;
  paintPortalGlow(portalCanvas, ARENA_THEMES.play_sunset);
  const portalTex = new THREE.CanvasTexture(portalCanvas); portalTex.colorSpace = THREE.SRGBColorSpace;
  const portalGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.45), new THREE.MeshBasicMaterial({ map: portalTex, fog: false }));
  portalGlowMesh.position.set(0, 1.72, -0.14);
  portalGroup.add(pilL, pilR, archRing, portalGlowMesh); scene.add(portalGroup);

  const silhouetteGroup = new THREE.Group();
  const silMat = new THREE.MeshBasicMaterial({ color: 0x24195e });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe885, fog: false });
  [[-4.4, 0.3, -4.4, 2.0], [-2.9, 0.1, -3.9, 1.35], [4.4, 0.3, -4.4, 2.1], [2.9, 0.1, -3.9, 1.35]].forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), silMat); m.scale.set(1.2, 0.72, 0.8); m.position.set(x, y, z); silhouetteGroup.add(m);
  });
  const castleTowers = new THREE.Group();
  [[-3.65, -4.2, 1.9, 0.48], [3.75, -4.3, 2.15, 0.52], [-4.85, -5.2, 2.6, 0.58], [4.95, -5.1, 2.5, 0.55]].forEach(([x, z, h, r]) => {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 10), silMat); tw.position.set(x, h * 0.5, z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.15, h * 0.48, 10), silMat); roof.position.set(x, h + h * 0.22, z);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), winGlowMat); win.position.set(x, h * 0.68, z + r * 0.92);
    castleTowers.add(tw, roof, win);
  });
  silhouetteGroup.add(castleTowers); scene.add(silhouetteGroup);

  const groundMat = new THREE.MeshBasicMaterial({ color: 0x1b154a });
  const groundPlane = new THREE.Mesh(new THREE.CircleGeometry(24, 32), groundMat); groundPlane.rotation.x = -Math.PI * 0.5; groundPlane.position.y = -0.34; scene.add(groundPlane);

  const stageRoot = new THREE.Group(); turntableGroup.add(stageRoot);
  const floorCanvas = document.createElement('canvas'); floorCanvas.width = 512; floorCanvas.height = 512;
  paintArenaFloor(floorCanvas, ARENA_THEMES.play_sunset, 'play');
  const floorTex = new THREE.CanvasTexture(floorCanvas); floorTex.colorSpace = THREE.SRGBColorSpace;
  const podiumDisk = new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.22, 0.34, 40), new THREE.MeshToonMaterial({ color: 0x29255c, gradientMap: toonMap }));
  podiumDisk.position.y = -0.18; podiumDisk.receiveShadow = true; podiumDisk.add(addToonOutline(THREE, podiumDisk.geometry, 1.025, 0x110e24));
  const podiumTop = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 1.96, 0.05, 40), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.05 }));
  podiumTop.position.y = -0.02; podiumTop.receiveShadow = true;
  const neonRingMat = new THREE.MeshStandardMaterial({ color: 0xffd447, emissive: 0xffb300, emissiveIntensity: 0.85, roughness: 0.22 });
  const neonRing = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.055, 12, 48), neonRingMat); neonRing.rotation.x = Math.PI * 0.5; neonRing.position.y = -0.005;
  stageRoot.add(podiumDisk, podiumTop, neonRing);

  const dustItems = []; const dustGeo = new THREE.SphereGeometry(0.05, 8, 6);
  const dustMatA = new THREE.MeshBasicMaterial({ color: 0xfff099, transparent: true, opacity: 0.85, fog: false });
  const dustMatB = new THREE.MeshBasicMaterial({ color: 0x8cefff, transparent: true, opacity: 0.8, fog: false });
  for (let i = 0; i < 20; i += 1) {
    const m = new THREE.Mesh(dustGeo, i % 2 === 0 ? dustMatA : dustMatB); m.scale.setScalar(0.55 + (i % 4) * 0.32);
    const x = (Math.random() - 0.5) * 6.8; m.position.set(x, 0.2 + Math.random() * 3.1, -1.2 - Math.random() * 2.8); scene.add(m);
    dustItems.push({ mesh: m, baseX: x, spdY: 0.18 + (i % 4) * 0.08, ph: i * 0.9 });
  }

  const rainbowGroup = new THREE.Group(); rainbowGroup.position.set(0, 0.1, -2.5);
  [0xff6e91, 0xffd25a, 0x62eb9c, 0x5cc9ff].forEach((c, idx) => { rainbowGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.5 - idx * 0.15, 0.06, 10, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.52, fog: false }))); });
  rainbowGroup.visible = false; scene.add(rainbowGroup);

  const garden = buildGardenMesh(THREE, toonMap); garden.root.position.set(1.52, 0.0, -0.28); stageRoot.add(garden.root);
  let ladybugAvailable = true;

  const chestGroup = new THREE.Group(); chestGroup.position.set(-1.46, 0.0, 0.24); chestGroup.rotation.y = 0.45;
  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.32), new THREE.MeshToonMaterial({ color: 0xba622e, gradientMap: toonMap })); chestBox.position.y = 0.14; chestBox.castShadow = true; chestBox.add(addToonOutline(THREE, chestBox.geometry, 1.07));
  const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 12, 1, false, 0, Math.PI), new THREE.MeshToonMaterial({ color: 0xd97a38, gradientMap: toonMap })); chestLid.rotation.z = Math.PI * 0.5; chestLid.rotation.x = -Math.PI * 0.5; chestLid.position.y = 0.28;
  const chestLock = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.36), new THREE.MeshBasicMaterial({ color: 0xffe45e })); chestLock.position.y = 0.22;
  chestGroup.add(chestBox, chestLid, chestLock); markRole(chestGroup, 'chest'); stageRoot.add(chestGroup);

  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), new THREE.MeshToonMaterial({ map: makeBallTexture(THREE), gradientMap: toonMap }));
  ballMesh.castShadow = true; ballMesh.position.set(1.18, 0.22, 0.92); ballMesh.add(addToonOutline(THREE, ballMesh.geometry, 1.06));
  markRole(ballMesh, 'ball'); stageRoot.add(ballMesh); const ballPhys = { vy: 0, spin: 0 };

  const bathProps = new THREE.Group();
  const showerHead = new THREE.Group(); showerHead.position.set(0, 2.45, -0.1);
  const sPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 10), new THREE.MeshStandardMaterial({ color: 0xdbe6f5, metalness: 0.45, roughness: 0.25 })); sPipe.position.y = 0.35;
  const sBell = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 16), new THREE.MeshToonMaterial({ color: 0x70d0ff, gradientMap: toonMap })); sBell.position.y = 0.02;
  showerHead.add(sPipe, sBell); markRole(showerHead, 'shower');
  const spongeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.18, 0.24), new THREE.MeshToonMaterial({ color: 0xffe44d, gradientMap: toonMap }));
  spongeMesh.position.set(-1.28, 0.10, 0.72); spongeMesh.rotation.y = 0.35; spongeMesh.add(addToonOutline(THREE, spongeMesh.geometry, 1.07));
  markRole(spongeMesh, 'sponge'); bathProps.add(showerHead, spongeMesh); stageRoot.add(bathProps);

  const lampGroup = new THREE.Group(); lampGroup.position.set(1.42, 0.0, -0.22);
  const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.13, 1.52, 12), new THREE.MeshToonMaterial({ color: 0xdba94f, gradientMap: toonMap })); lampStand.position.y = 0.76;
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0a8, emissive: 0xffd24d, emissiveIntensity: 0.95, roughness: 0.2 });
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.32, 16), lampBulbMat); lampShade.position.y = 1.56;
  lampGroup.add(lampStand, lampShade); markRole(lampGroup, 'lamp'); stageRoot.add(lampGroup);

  const decorGroup = new THREE.Group(); stageRoot.add(decorGroup);
  const compGroup = new THREE.Group(); stageRoot.add(compGroup);

  const starGroup = new THREE.Group();
  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffe659, fog: false }));
  const starTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xfff099, transparent: true, opacity: 0.65, fog: false }));
  starTail.rotation.z = Math.PI * 0.5; starTail.position.x = -0.45;
  starGroup.add(starCore, starTail); starGroup.visible = false; markRole(starGroup, 'star'); scene.add(starGroup);

  let starActive = false; let nextStarIn = 7; let rainbowTimer = 0;
  let lastThemeKey = ''; let lastDecorKey = ''; let lastCompId = '';

  const syncState = (pet, room = 'play') => {
    if (!pet) return;
    const isSleep = Boolean(pet.isSleeping); const dayKey = pet.dayTimeTheme || 'sunset';
    const themeKey = room === 'play' ? `play_${dayKey}` : (room === 'sleep' ? (isSleep ? 'sleep_asleep' : 'sleep_awake') : room);
    if (themeKey !== lastThemeKey) {
      lastThemeKey = themeKey; const th = ARENA_THEMES[themeKey] || ARENA_THEMES.play_sunset;
      paintBackdrop(bgCanvas, th); bgTex.needsUpdate = true;
      paintPortalGlow(portalCanvas, th); portalTex.needsUpdate = true;
      paintArenaFloor(floorCanvas, th, room); floorTex.needsUpdate = true;
      silMat.color.setHex(th.sil); groundMat.color.setHex(th.sil);
    }
    const ringHex = ROOM_ACCENTS[pet.roomTheme] || ROOM_ACCENTS.royal;
    neonRingMat.color.setHex(ringHex); neonRingMat.emissive.setHex(ringHex);
    castleTowers.scale.y = 0.78 + Math.round(clamp(pet.houseLevel, 1, 4, 1)) * 0.14; castleTowers.visible = room === 'play';
    garden.root.visible = room === 'play'; garden.sync(pet.gardenPlant, ladybugAvailable);
    ballMesh.visible = room === 'play'; bathProps.visible = room === 'bath'; lampGroup.visible = room === 'sleep';
    lampBulbMat.emissiveIntensity = isSleep ? 0.1 : 0.95; lampBulbMat.color.setHex(isSleep ? 0x5c648a : 0xfff0a8);
    chestGroup.visible = room !== 'sleep' && Boolean(pet.daily?.mysteryBoxReady) && !pet.daily?.mysteryBoxOpened;
    rainbowGroup.visible = (room === 'play' && Array.isArray(pet.equipped?.garden) && pet.equipped.garden.includes('garden_rainbow')) || rainbowTimer > 0;

    const placed = (pet.roomDecors?.placed || []).filter((d) => d.room === room);
    const dKey = `${room}:${placed.map((d) => d.id).join(',')}`;
    if (dKey !== lastDecorKey) {
      lastDecorKey = dKey; disposeObject3D(decorGroup); decorGroup.clear();
      placed.slice(0, 4).forEach((d, idx) => {
        const mesh = buildDecorMesh(THREE, d.id, toonMap);
        const angle = -2.42 + idx * 0.56; mesh.position.set(Math.cos(angle) * 1.48, 0, Math.sin(angle) * 1.48); mesh.lookAt(0, 0.2, 0);
        decorGroup.add(mesh);
      });
    }
    const compId = room === 'play' ? (pet.equipped?.companion || '') : '';
    if (compId !== lastCompId) { lastCompId = compId; disposeObject3D(compGroup); compGroup.clear(); if (compId) compGroup.add(buildCompanionMesh(THREE, compId, toonMap)); }
  };

  const update = (dt, t, room = 'play') => {
    if (rainbowTimer > 0) rainbowTimer = Math.max(0, rainbowTimer - dt);
    dustItems.forEach((d) => { d.mesh.position.y += d.spdY * dt; d.mesh.position.x = d.baseX + Math.sin(t * 1.1 + d.ph) * 0.22; if (d.mesh.position.y > 3.5) d.mesh.position.y = 0.15; });
    if (garden.root.visible) {
      garden.plantDyn.rotation.z = Math.sin(t * 2.1) * 0.06;
      if (garden.waterBadge.visible) { garden.waterBadge.position.y = 0.64 + Math.sin(t * 4.2) * 0.06; garden.waterBadge.rotation.y += dt * 2.4; }
      if (garden.ladybug.visible) garden.ladybug.rotation.y = Math.sin(t * 3.5) * 0.5;
    }
    if (chestGroup.visible) { chestGroup.position.y = Math.abs(Math.sin(t * 4.2)) * 0.14; chestGroup.rotation.z = Math.sin(t * 5.2) * 0.07; }
    if (ballMesh.visible) {
      ballPhys.vy -= 9.5 * dt; ballMesh.position.y += ballPhys.vy * dt;
      if (ballMesh.position.y < 0.22) { ballMesh.position.y = 0.22; ballPhys.vy = Math.abs(ballPhys.vy) > 0.6 ? -ballPhys.vy * 0.52 : 0; }
      ballMesh.rotation.x += ballPhys.spin * dt; ballPhys.spin *= Math.exp(-2.8 * dt);
    }
    // Animacja sprężystego podskoku klikniętych 3D mebelków
    decorGroup.children.forEach((dc) => {
      if ((dc.userData.bounce || 0) > 0) {
        dc.userData.bounce = Math.max(0, dc.userData.bounce - dt * 2.5);
        dc.position.y = Math.sin(dc.userData.bounce * Math.PI) * 0.28;
      }
    });
    if (compGroup.children.length > 0) {
      const c = compGroup.children[0];
      if (lastCompId === 'comp_butterfly') {
        c.position.set(Math.cos(t * 1.9) * 1.48, 1.35 + Math.sin(t * 3.1) * 0.22, Math.sin(t * 1.9) * 1.12); c.rotation.y = -t * 1.9;
        if (c.userData.wings) { c.userData.wings[0].rotation.y = Math.sin(t * 14) * 0.65; c.userData.wings[1].rotation.y = -Math.sin(t * 14) * 0.65; }
      } else {
        c.position.set(-1.38, lastCompId === 'comp_puppy' ? 0.18 + Math.abs(Math.sin(t * 3.8)) * 0.14 : 1.18 + Math.sin(t * 2.4) * 0.15, -0.45);
        c.rotation.y = 0.55 + Math.sin(t * 1.4) * 0.18;
      }
    }
    if (room === 'play') {
      if (starActive) { starGroup.position.x += 2.45 * dt; starGroup.position.y -= 0.35 * dt; starCore.rotation.z += dt * 4.5; if (starGroup.position.x > 4.8) { starActive = false; starGroup.visible = false; } }
      else { nextStarIn -= dt; if (nextStarIn <= 0) { nextStarIn = 15 + Math.random() * 7; starActive = true; starGroup.visible = true; starGroup.position.set(-4.6, 2.25 + Math.random() * 0.5, -1.2); } }
    } else if (starActive) { starActive = false; starGroup.visible = false; }
  };

  return {
    stageRoot, syncState, update,
    kickBall() { ballPhys.vy = 4.6; ballPhys.spin = 8.5; },
    showBathRainbow() { rainbowTimer = 6.5; },
    interactDecor(decorId) {
      const target = decorGroup.children.find((c) => c.userData.decorId === decorId);
      if (target) {
        target.userData.bounce = 1;
        if (target.userData.lampMat) {
          target.userData.lampIdx = ((target.userData.lampIdx || 0) + 1) % LAMP_CYCLE.length;
          target.userData.lampMat.color.setHex(LAMP_CYCLE[target.userData.lampIdx]);
        }
      }
      if (decorId === 'decor_lamp') return '🏮 Zmieniam kolorek lampki!';
      if (decorId === 'decor_bear') return '🧸 Przytulas dla misia!';
      if (decorId === 'decor_shelf') return '📚 Moja półka ze skarbami!';
      if (decorId === 'decor_pillow') return '🛋️ Ale miękka poduszka!';
      return '✨ Mój piękny pokoik!';
    },
    claimGardenBonus() {
      if (!ladybugAvailable) return null;
      ladybugAvailable = false; garden.ladybug.visible = false;
      return garden.root.position.clone().add(new THREE.Vector3(0, 0.45, 0));
    },
    catchShootingStar() { if (!starActive) return null; const pos = starGroup.position.clone(); starActive = false; starGroup.visible = false; return pos; },
    getGardenWorldPos() { return garden.root.position.clone().add(new THREE.Vector3(0, 0.55, 0)); },
    getChestWorldPos() { return chestGroup.position.clone().add(new THREE.Vector3(0, 0.4, 0)); }
  };
}
