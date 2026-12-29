/**
 * Królestwo Leny v10.0 — 3D Arena „Melodie Stadium” (Brawl Stars 1:1 — Screen 4 & Screen 6)
 * Krok 2 | Płynąca wzorzysta tapeta 3D, ciepły reflektor za Mruczkiem, łuki trybun, malowana scena & interakcje
 */

import { clamp } from './storage.js';
import { addToonOutline, disposeObject3D, getToonGradientMap } from './three_engine.js';

const ARENA_THEMES = Object.freeze({
  play_sunset:  { bgA: '#c91aa6', bgB: '#6a0e9c', pat: 'rgba(20,4,36,0.16)', spotA: 'rgba(255,248,196,0.92)', spotB: 'rgba(255,190,82,0.42)', rail: 0xffe047, stand: 0x5c1182, stageA: '#ff4da6', stageB: '#8e1687', ring: 0xffd447, star: '#ffe86b' },
  play_day:     { bgA: '#ff9d26', bgB: '#db580b', pat: 'rgba(58,18,0,0.14)',  spotA: 'rgba(255,252,218,0.92)', spotB: 'rgba(255,230,112,0.45)', rail: 0xfff05c, stand: 0xb84308, stageA: '#ff7e29', stageB: '#b84214', ring: 0xffe047, star: '#fff27a' },
  play_night:   { bgA: '#1c88ff', bgB: '#0744c4', pat: 'rgba(6,16,52,0.17)',  spotA: 'rgba(220,250,255,0.90)', spotB: 'rgba(84,212,255,0.40)', rail: 0x5ce8ff, stand: 0x0a2f8a, stageA: '#1d75ff', stageB: '#0d3b9e', ring: 0x54e8ff, star: '#8ceeff' },
  kitchen:      { bgA: '#ff7a59', bgB: '#b3305c', pat: 'rgba(42,8,24,0.15)',  spotA: 'rgba(255,248,210,0.90)', spotB: 'rgba(255,196,102,0.40)', rail: 0xffd84d, stand: 0x7d1e48, stageA: '#e07a5f', stageB: '#8c3c2f', ring: 0xffcf4d, star: '#ffe885' },
  bath:         { bgA: '#22d3ee', bgB: '#0369a1', pat: 'rgba(4,24,48,0.16)',  spotA: 'rgba(235,255,255,0.92)', spotB: 'rgba(103,232,249,0.42)', rail: 0x67e8f9, stand: 0x074b7a, stageA: '#38bdf8', stageB: '#0c5c94', ring: 0x5effea, star: '#b5faff' },
  sleep_awake:  { bgA: '#7c3aed', bgB: '#312e81', pat: 'rgba(10,8,40,0.18)',  spotA: 'rgba(250,235,255,0.88)', spotB: 'rgba(192,132,252,0.38)', rail: 0xc084fc, stand: 0x261e6b, stageA: '#6d28d9', stageB: '#3b1d78', ring: 0xc084fc, star: '#ffe87a' },
  sleep_asleep: { bgA: '#1e1b4b', bgB: '#090d29', pat: 'rgba(180,200,255,0.08)', spotA: 'rgba(148,178,255,0.48)', spotB: 'rgba(79,70,229,0.18)', rail: 0x6366f1, stand: 0x101336, stageA: '#2a2863', stageB: '#121338', ring: 0x818cf8, star: '#a5b4fc' }
});

const ROOM_ACCENTS = Object.freeze({ lavender: 0xc084fc, sakura: 0xff78c2, sky: 0x4fd8ff, mint: 0x4df0b5, royal: 0xffe047 });
const PLANT_HEX = Object.freeze({ star_rose: 0xff69b4, crystal_lotus: 0x5ce8ff, rainbow_sunflower: 0xffd53d, space_cactus: 0xb788ff });
const LAMP_CYCLE = Object.freeze([0xffe466, 0xff7ac6, 0x54e8ff, 0x6ef0a4]);

function markRole(obj, role) { obj.traverse((ch) => { if (!ch.userData?.isOutline) ch.userData.hitRole = role; }); }

function paintScrollingPattern(canvas, th) {
  const ctx = canvas.getContext('2d'); const s = canvas.width;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = th.pat;
  // Gwiazdka
  ctx.save(); ctx.translate(s * 0.24, s * 0.22); ctx.rotate(-0.22);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) { const r = i % 2 === 0 ? 22 : 10; const a = (Math.PI * i) / 5 - Math.PI / 2; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.restore();
  // Korona
  ctx.save(); ctx.translate(s * 0.74, s * 0.72); ctx.rotate(0.18);
  ctx.beginPath(); ctx.moveTo(-20, 14); ctx.lineTo(-24, -10); ctx.lineTo(-9, 1); ctx.lineTo(0, -18); ctx.lineTo(9, 1); ctx.lineTo(24, -10); ctx.lineTo(20, 14); ctx.closePath(); ctx.fill(); ctx.restore();
  // Łapka
  ctx.save(); ctx.translate(s * 0.24, s * 0.76); ctx.rotate(0.24);
  ctx.beginPath(); ctx.arc(0, 5, 11, 0, Math.PI * 2); ctx.arc(-11, -8, 5, 0, Math.PI * 2); ctx.arc(0, -13, 5, 0, Math.PI * 2); ctx.arc(11, -8, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // Kryształ
  ctx.save(); ctx.translate(s * 0.76, s * 0.24); ctx.rotate(-0.18);
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(15, 0); ctx.lineTo(0, 20); ctx.lineTo(-15, 0); ctx.closePath(); ctx.fill(); ctx.restore();
}

function paintBackdropGrad(canvas, th) {
  const ctx = canvas.getContext('2d'); const w = canvas.width; const h = canvas.height;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 18, w * 0.5, h * 0.5, w * 0.62);
  g.addColorStop(0, th.bgA); g.addColorStop(1, th.bgB);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

function paintSpotlightTex(canvas, th) {
  const ctx = canvas.getContext('2d'); const w = canvas.width; const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.56, 12, w * 0.5, h * 0.52, w * 0.48);
  g.addColorStop(0, th.spotA); g.addColorStop(0.45, th.spotB); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

function paintStageFloor(canvas, th, room) {
  const ctx = canvas.getContext('2d'); const s = canvas.width; const c = s * 0.5;
  const g = ctx.createRadialGradient(c, c, 24, c, c, c);
  g.addColorStop(0, th.stageA); g.addColorStop(0.72, th.stageB); g.addColorStop(1, '#120829');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 7;
  [c * 0.34, c * 0.60, c * 0.86].forEach((r) => { ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.stroke(); });
  // Promienie podłogowe sceny (jak stadion Melodie!)
  ctx.save(); ctx.translate(c, c);
  for (let i = 0; i < 16; i += 1) {
    const a = (Math.PI * 2 * i) / 16;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(9,13,31,0.12)';
    ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(Math.cos(a) * c * 0.25, Math.sin(a) * c * 0.25); ctx.lineTo(Math.cos(a) * c * 0.94, Math.sin(a) * c * 0.94); ctx.stroke();
  }
  ctx.fillStyle = room === 'bath' ? 'rgba(255,255,255,0.28)' : 'rgba(255,232,89,0.28)';
  ctx.strokeStyle = th.star; ctx.lineWidth = 6; ctx.beginPath();
  for (let i = 0; i < 10; i += 1) { const r = i % 2 === 0 ? c * 0.28 : c * 0.13; const a = (Math.PI * i) / 5 - Math.PI / 2; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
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
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.24, 16), new THREE.MeshToonMaterial({ color: 0xeb7844, gradientMap: toonMap }));
  pot.position.y = 0.12; pot.castShadow = true; pot.add(addToonOutline(THREE, pot.geometry, 1.07, 0x090d1f));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.06, 16), new THREE.MeshToonMaterial({ color: 0xffa05c, gradientMap: toonMap }));
  rim.position.y = 0.24; rim.add(addToonOutline(THREE, rim.geometry, 1.07, 0x090d1f));
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), new THREE.MeshBasicMaterial({ color: 0x472d1c })); soil.position.y = 0.265;
  root.add(pot, rim, soil);

  const plantDyn = new THREE.Group(); plantDyn.position.y = 0.27; root.add(plantDyn);
  const waterBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 1), new THREE.MeshStandardMaterial({ color: 0x4ce8ff, emissive: 0x1696d6, emissiveIntensity: 0.7, roughness: 0.15 }));
  waterBadge.scale.set(0.75, 1.25, 0.75); waterBadge.position.set(0.20, 0.64, 0.08); root.add(waterBadge);

  const ladybug = new THREE.Group(); ladybug.position.set(-0.20, 0.29, 0.14);
  const lbBody = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3355 })); lbBody.scale.set(1.0, 0.72, 1.15);
  const lbDot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe454 })); lbDot.position.set(0, 0.038, 0.02);
  ladybug.add(lbBody, lbDot); ladybug.visible = false; root.add(ladybug);

  let lastKey = '';
  const sync = (plant, showLadybug = false) => {
    const stage = Math.round(clamp(plant?.stage, 0, 3, 0)); const sp = plant?.species || 'star_rose';
    waterBadge.visible = (plant?.waterDrops || 0) > 0; ladybug.visible = showLadybug && stage >= 1;
    const key = `${sp}|${stage}`; if (key === lastKey) return; lastKey = key;
    disposeObject3D(plantDyn); plantDyn.clear();
    const leafMat = new THREE.MeshToonMaterial({ color: 0x49e682, gradientMap: toonMap });
    const flMat = new THREE.MeshToonMaterial({ color: PLANT_HEX[sp] || 0xff69b4, gradientMap: toonMap });
    const stemH = 0.14 + stage * 0.11;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, stemH, 10), leafMat); stem.position.y = stemH * 0.5; plantDyn.add(stem);
    if (stage >= 1) [-1, 1].forEach((s) => { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), leafMat); lf.scale.set(1.5, 0.35, 0.75); lf.position.set(s * 0.09, stemH * 0.55, 0); lf.rotation.z = s * 0.45; plantDyn.add(lf); });
    if (stage === 2) { const bud = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), flMat); bud.position.y = stemH + 0.05; bud.add(addToonOutline(THREE, bud.geometry, 1.08, 0x090d1f)); plantDyn.add(bud); }
    else if (stage >= 3) {
      const head = new THREE.Group(); head.position.y = stemH + 0.06;
      for (let i = 0; i < 6; i += 1) { const a = (Math.PI * 2 * i) / 6; const p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), flMat); p.scale.set(1.2, 0.7, 0.9); p.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.02); head.add(p); }
      const mid = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe45e })); mid.position.z = 0.04; head.add(mid); plantDyn.add(head);
    }
    markRole(root, 'plant'); markRole(ladybug, 'garden_bonus');
  };
  markRole(root, 'plant'); markRole(ladybug, 'garden_bonus');
  return { root, plantDyn, waterBadge, ladybug, sync };
}

function buildDecorMesh(THREE, id, toonMap) {
  const g = new THREE.Group(); const tm = (col) => new THREE.MeshToonMaterial({ color: col, gradientMap: toonMap });
  if (id === 'decor_pillow') {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), tm(0xff7ec2)); p.scale.set(1.25, 0.55, 0.95); p.position.y = 0.12; p.add(addToonOutline(THREE, p.geometry, 1.06, 0x090d1f)); g.add(p);
  } else if (id === 'decor_bear') {
    const bm = tm(0xd48a50);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bm); b.position.y = 0.14; b.add(addToonOutline(THREE, b.geometry, 1.07, 0x090d1f));
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bm); h.position.y = 0.30; h.add(addToonOutline(THREE, h.geometry, 1.07, 0x090d1f)); g.add(b, h);
  } else if (id === 'decor_lamp') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.20, 12), tm(0x4d5a94)); base.position.y = 0.10;
    const shadeMat = new THREE.MeshBasicMaterial({ color: LAMP_CYCLE[0] }); const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.18, 14), shadeMat); shade.position.y = 0.27;
    g.userData.lampMat = shadeMat; g.userData.lampIdx = 0; g.add(base, shade);
  } else if (id === 'decor_shelf') {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.05, 0.16), tm(0x9e633c)); pl.position.y = 0.16;
    const tr = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xffd84d })); tr.position.y = 0.26; g.add(pl, tr);
  } else if (id === 'decor_poster') {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.04), tm(0x2d3b78)); fr.position.y = 0.24;
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xffe059 })); st.position.set(0, 0.24, 0.04); g.add(fr, st);
  } else {
    const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.15, 12), tm(0xd47646)); pt.position.y = 0.075;
    const bs = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 1), tm(0x55e68e)); bs.position.y = 0.22; g.add(pt, bs);
  }
  g.userData.decorId = id; g.userData.bounce = 0; markRole(g, id); return g;
}

function buildCompanionMesh(THREE, compId, toonMap) {
  const g = new THREE.Group(); const tm = (col) => new THREE.MeshToonMaterial({ color: col, gradientMap: toonMap });
  if (compId === 'comp_puppy') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), tm(0xf7c360)); b.scale.set(1.2, 0.9, 0.9); b.add(addToonOutline(THREE, b.geometry, 1.07, 0x090d1f));
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), tm(0xf7c360)); h.position.set(-0.12, 0.13, 0.04); h.add(addToonOutline(THREE, h.geometry, 1.07, 0x090d1f)); g.add(b, h);
  } else if (compId === 'comp_owl') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), tm(0xf5f9ff)); b.scale.set(0.95, 1.2, 0.9); b.add(addToonOutline(THREE, b.geometry, 1.07, 0x090d1f));
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 6), tm(0xffb742)); bk.rotation.x = Math.PI * 0.5; bk.position.set(0, 0.02, 0.15); g.add(b, bk);
  } else if (compId === 'comp_dragon') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), tm(0x52ebad)); b.scale.set(1.25, 0.85, 0.85); b.add(addToonOutline(THREE, b.geometry, 1.07, 0x090d1f));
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

  // 1. Nasycone tło stadionowe + DRIFTOWANA WZORZYSTA TAPETA 3D (jak Screen 4 & 6!)
  const gradCv = document.createElement('canvas'); gradCv.width = 512; gradCv.height = 512;
  paintBackdropGrad(gradCv, ARENA_THEMES.play_sunset);
  const gradTex = new THREE.CanvasTexture(gradCv); gradTex.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshBasicMaterial({ map: gradTex, depthWrite: false, fog: false })));
  scene.children[scene.children.length - 1].position.set(0, 1.4, -7.8);

  const patCv = document.createElement('canvas'); patCv.width = 256; patCv.height = 256;
  paintScrollingPattern(patCv, ARENA_THEMES.play_sunset);
  const patTex = new THREE.CanvasTexture(patCv);
  patTex.wrapS = THREE.RepeatWrapping; patTex.wrapT = THREE.RepeatWrapping;
  patTex.repeat.set(9, 5.2); patTex.colorSpace = THREE.SRGBColorSpace;
  const patWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 13), new THREE.MeshBasicMaterial({ map: patTex, transparent: true, depthWrite: false, fog: false }));
  patWall.position.set(0, 1.4, -7.5); scene.add(patWall);

  // 2. Ciepły reflektor stadionowy dokładnie za plecami Mruczka (jak Melodie Screen 4!)
  const spotCv = document.createElement('canvas'); spotCv.width = 256; spotCv.height = 256;
  paintSpotlightTex(spotCv, ARENA_THEMES.play_sunset);
  const spotTex = new THREE.CanvasTexture(spotCv); spotTex.colorSpace = THREE.SRGBColorSpace;
  const spotPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.9), new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false, fog: false }));
  spotPlane.position.set(0, 1.42, -2.55); scene.add(spotPlane);

  // 3. Zaokrąglone trybuny & świetliste barierki stadionowe w tle (zamiast pudełek!)
  const stadiumGroup = new THREE.Group();
  const standMat = new THREE.MeshBasicMaterial({ color: 0x5c1182, transparent: true, opacity: 0.72, fog: false });
  const railMat = new THREE.MeshBasicMaterial({ color: 0xffe047, fog: false });
  const arcRail1 = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.055, 8, 48, Math.PI), railMat);
  arcRail1.rotation.x = Math.PI * 0.5; arcRail1.rotation.z = Math.PI; arcRail1.position.set(0, 0.38, -1.6);
  const arcBand1 = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.85, 0.78, 36, 1, true, Math.PI * 0.55, Math.PI * 0.9), standMat);
  arcBand1.position.set(0, -0.02, -1.6);
  stadiumGroup.add(arcRail1, arcBand1);
  // 2 ukośne smugi reflektorów stadionowych
  const beamGeo = new THREE.PlaneGeometry(0.95, 5.2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff5c4, transparent: true, opacity: 0.14, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const beamL = new THREE.Mesh(beamGeo, beamMat); beamL.position.set(-2.3, 2.2, -3.4); beamL.rotation.z = -0.44;
  const beamR = new THREE.Mesh(beamGeo, beamMat); beamR.position.set(2.3, 2.2, -3.4); beamR.rotation.z = 0.44;
  stadiumGroup.add(beamL, beamR); scene.add(stadiumGroup);

  // 4. Malowany 3D Podest Bohatera (w turntableGroup)
  const stageRoot = new THREE.Group(); turntableGroup.add(stageRoot);
  const floorCv = document.createElement('canvas'); floorCv.width = 512; floorCv.height = 512;
  paintStageFloor(floorCv, ARENA_THEMES.play_sunset, 'play');
  const floorTex = new THREE.CanvasTexture(floorCv); floorTex.colorSpace = THREE.SRGBColorSpace;
  const podiumDisk = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 2.28, 0.36, 44), new THREE.MeshToonMaterial({ color: 0x26144d, gradientMap: toonMap }));
  podiumDisk.position.y = -0.19; podiumDisk.receiveShadow = true; podiumDisk.add(addToonOutline(THREE, podiumDisk.geometry, 1.028, 0x090d1f));
  const podiumTop = new THREE.Mesh(new THREE.CylinderGeometry(1.96, 1.98, 0.05, 44), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.56, metalness: 0.08 }));
  podiumTop.position.y = -0.02; podiumTop.receiveShadow = true;
  const neonRingMat = new THREE.MeshStandardMaterial({ color: 0xffd447, emissive: 0xffb300, emissiveIntensity: 0.9, roughness: 0.2 });
  const neonRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.06, 12, 48), neonRingMat); neonRing.rotation.x = Math.PI * 0.5; neonRing.position.y = -0.005;
  stageRoot.add(podiumDisk, podiumTop, neonRing);

  // 5. Magiczne pyłki światła
  const dustItems = []; const dustGeo = new THREE.SphereGeometry(0.05, 8, 6);
  const dustMatA = new THREE.MeshBasicMaterial({ color: 0xfff099, transparent: true, opacity: 0.88, fog: false });
  const dustMatB = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, fog: false });
  for (let i = 0; i < 18; i += 1) {
    const m = new THREE.Mesh(dustGeo, i % 2 === 0 ? dustMatA : dustMatB); m.scale.setScalar(0.5 + (i % 4) * 0.3);
    const x = (Math.random() - 0.5) * 6.8; m.position.set(x, 0.2 + Math.random() * 3.0, -1.2 - Math.random() * 2.4); scene.add(m);
    dustItems.push({ mesh: m, baseX: x, spdY: 0.2 + (i % 4) * 0.08, ph: i * 0.9 });
  }

  // 6. Tęcza, Ogródek + Biedronka, Skrzynia, Piłka, Łazienka, Lampka, Mebelki, Towarzysz, Gwiazda
  const rainbowGroup = new THREE.Group(); rainbowGroup.position.set(0, 0.1, -2.2);
  [0xff6e91, 0xffd25a, 0x62eb9c, 0x5cc9ff].forEach((c, idx) => { rainbowGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.45 - idx * 0.15, 0.06, 10, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.58, fog: false }))); });
  rainbowGroup.visible = false; scene.add(rainbowGroup);

  const garden = buildGardenMesh(THREE, toonMap); garden.root.position.set(1.52, 0.0, -0.28); stageRoot.add(garden.root);
  let ladybugAvailable = true;

  const chestGroup = new THREE.Group(); chestGroup.position.set(-1.46, 0.0, 0.24); chestGroup.rotation.y = 0.45;
  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.32), new THREE.MeshToonMaterial({ color: 0xc96c2e, gradientMap: toonMap })); chestBox.position.y = 0.14; chestBox.castShadow = true; chestBox.add(addToonOutline(THREE, chestBox.geometry, 1.07, 0x090d1f));
  const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.46, 12, 1, false, 0, Math.PI), new THREE.MeshToonMaterial({ color: 0xe88838, gradientMap: toonMap })); chestLid.rotation.z = Math.PI * 0.5; chestLid.rotation.x = -Math.PI * 0.5; chestLid.position.y = 0.28;
  const chestLock = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.36), new THREE.MeshBasicMaterial({ color: 0xffe84d })); chestLock.position.y = 0.22;
  chestGroup.add(chestBox, chestLid, chestLock); markRole(chestGroup, 'chest'); stageRoot.add(chestGroup);

  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), new THREE.MeshToonMaterial({ map: makeBallTexture(THREE), gradientMap: toonMap }));
  ballMesh.castShadow = true; ballMesh.position.set(1.18, 0.22, 0.92); ballMesh.add(addToonOutline(THREE, ballMesh.geometry, 1.07, 0x090d1f));
  markRole(ballMesh, 'ball'); stageRoot.add(ballMesh); const ballPhys = { vy: 0, spin: 0 };

  const bathProps = new THREE.Group();
  const showerHead = new THREE.Group(); showerHead.position.set(0, 2.45, -0.1);
  const sPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 10), new THREE.MeshStandardMaterial({ color: 0xdbe6f5, metalness: 0.45, roughness: 0.25 })); sPipe.position.y = 0.35;
  const sBell = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 16), new THREE.MeshToonMaterial({ color: 0x70d0ff, gradientMap: toonMap })); sBell.position.y = 0.02;
  showerHead.add(sPipe, sBell); markRole(showerHead, 'shower');
  const spongeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.18, 0.24), new THREE.MeshToonMaterial({ color: 0xffe44d, gradientMap: toonMap }));
  spongeMesh.position.set(-1.28, 0.10, 0.72); spongeMesh.rotation.y = 0.35; spongeMesh.add(addToonOutline(THREE, spongeMesh.geometry, 1.07, 0x090d1f));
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
  const starTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xfff099, transparent: true, opacity: 0.68, fog: false }));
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
      paintBackdropGrad(gradCv, th); gradTex.needsUpdate = true;
      paintScrollingPattern(patCv, th); patTex.needsUpdate = true;
      paintSpotlightTex(spotCv, th); spotTex.needsUpdate = true;
      paintStageFloor(floorCv, th, room); floorTex.needsUpdate = true;
      railMat.color.setHex(th.rail); standMat.color.setHex(th.stand);
    }
    const ringHex = ROOM_ACCENTS[pet.roomTheme] || ROOM_ACCENTS.royal;
    neonRingMat.color.setHex(ringHex); neonRingMat.emissive.setHex(ringHex);
    garden.root.visible = room === 'play'; garden.sync(pet.gardenPlant, ladybugAvailable);
    ballMesh.visible = room === 'play'; bathProps.visible = room === 'bath'; lampGroup.visible = room === 'sleep';
    lampBulbMat.emissiveIntensity = isSleep ? 0.1 : 0.95; lampBulbMat.color.setHex(isSleep ? 0x5c648a : 0xfff0a8);
    chestGroup.visible = room !== 'sleep' && Boolean(pet.daily?.mysteryBoxReady) && !pet.daily?.mysteryBoxOpened;
    rainbowGroup.visible = (room === 'play' && Array.isArray(pet.equipped?.garden) && pet.equipped.garden.includes('garden_rainbow')) || rainbowTimer > 0;

    const placed = (pet.roomDecors?.placed || []).filter((d) => d.room === room);
    const dKey = `${room}:${placed.map((d) => d.id).join(',')}`;
    if (dKey !== lastDecorKey) {
      lastDecorKey = dKey; disposeObject3D(decorGroup); decorGroup.clear();
      placed.slice(0, 4).forEach((d, idx) => { const mesh = buildDecorMesh(THREE, d.id, toonMap); const a = -2.42 + idx * 0.56; mesh.position.set(Math.cos(a) * 1.48, 0, Math.sin(a) * 1.48); mesh.lookAt(0, 0.2, 0); decorGroup.add(mesh); });
    }
    const compId = room === 'play' ? (pet.equipped?.companion || '') : '';
    if (compId !== lastCompId) { lastCompId = compId; disposeObject3D(compGroup); compGroup.clear(); if (compId) compGroup.add(buildCompanionMesh(THREE, compId, toonMap)); }
  };

  const update = (dt, t, room = 'play') => {
    // Płynące ukośne wzorki stadionowe 3D (Brawl Stars vibe!)
    patTex.offset.x = (patTex.offset.x + dt * 0.045) % 1;
    patTex.offset.y = (patTex.offset.y - dt * 0.032) % 1;
    beamL.rotation.z = -0.44 + Math.sin(t * 0.7) * 0.08;
    beamR.rotation.z = 0.44 - Math.sin(t * 0.7) * 0.08;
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
    decorGroup.children.forEach((dc) => { if ((dc.userData.bounce || 0) > 0) { dc.userData.bounce = Math.max(0, dc.userData.bounce - dt * 2.5); dc.position.y = Math.sin(dc.userData.bounce * Math.PI) * 0.28; } });
    if (compGroup.children.length > 0) {
      const c = compGroup.children[0];
      if (lastCompId === 'comp_butterfly') {
        c.position.set(Math.cos(t * 1.9) * 1.48, 1.35 + Math.sin(t * 3.1) * 0.22, Math.sin(t * 1.9) * 1.12); c.rotation.y = -t * 1.9;
        if (c.userData.wings) { c.userData.wings[0].rotation.y = Math.sin(t * 14) * 0.65; c.userData.wings[1].rotation.y = -Math.sin(t * 14) * 0.65; }
      } else { c.position.set(-1.38, lastCompId === 'comp_puppy' ? 0.18 + Math.abs(Math.sin(t * 3.8)) * 0.14 : 1.18 + Math.sin(t * 2.4) * 0.15, -0.45); c.rotation.y = 0.55 + Math.sin(t * 1.4) * 0.18; }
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
      if (target) { target.userData.bounce = 1; if (target.userData.lampMat) { target.userData.lampIdx = ((target.userData.lampIdx || 0) + 1) % LAMP_CYCLE.length; target.userData.lampMat.color.setHex(LAMP_CYCLE[target.userData.lampIdx]); } }
      if (decorId === 'decor_lamp') return '🏮 Zmieniam kolorek lampki!';
      if (decorId === 'decor_bear') return '🧸 Przytulas dla misia!';
      if (decorId === 'decor_shelf') return '📚 Moja półka ze skarbami!';
      if (decorId === 'decor_pillow') return '🛋️ Ale miękka poduszka!';
      return '✨ Mój piękny pokoik!';
    },
    claimGardenBonus() { if (!ladybugAvailable) return null; ladybugAvailable = false; garden.ladybug.visible = false; return garden.root.position.clone().add(new THREE.Vector3(0, 0.45, 0)); },
    catchShootingStar() { if (!starActive) return null; const pos = starGroup.position.clone(); starActive = false; starGroup.visible = false; return pos; },
    getGardenWorldPos() { return garden.root.position.clone().add(new THREE.Vector3(0, 0.55, 0)); },
    getChestWorldPos() { return chestGroup.position.clone().add(new THREE.Vector3(0, 0.4, 0)); }
  };
}
