/**
 * Królestwo Leny v10.0 — 3D Bohater „Supercell Brawler v2” (styl Kit / Melodie / Shelly)
 * Krok 3 | Grube buty i rękawice, kurtka bohatera, grzywka, kępki policzków, oczy HD & 2 pływające 3D orby!
 */

import { clamp } from './storage.js';
import { addToonOutline, disposeObject3D, getToonGradientMap } from './three_engine.js';

const INK = 0x090d1f;

// Kuratorskie palety strojów Supercell dla każdego z 6 futer
const HERO_STYLES = Object.freeze({
  cream:    { fur: '#fff0d4', shade: '#e0b67e', muzzle: '#fffaf0', ear: '#ff8fb3', hair: '#f7a948', jacket: '#2563eb', trim: '#ffe047', cuff: '#38bdf8', boot: '#e11d48', sole: '#1e293b', scarf: '#ff3b78', irisTop: '#0369a1', irisBot: '#5ce1ff', orb: 0xff5ca8 },
  ginger:   { fur: '#ff9f43', shade: '#cc5b14', muzzle: '#ffe7c4', ear: '#ffb19e', hair: '#ff5226', jacket: '#16a34a', trim: '#ffe047', cuff: '#4ade80', boot: '#1d4ed8', sole: '#0f172a', scarf: '#ffe047', irisTop: '#166534', irisBot: '#4ade80', orb: 0xffe047 },
  lavender: { fur: '#d8b4fe', shade: '#9333ea', muzzle: '#f5ecff', ear: '#ff85d0', hair: '#ec4899', jacket: '#4f46e5', trim: '#5ce1ff', cuff: '#c084fc', boot: '#db2777', sole: '#1e1b4b', scarf: '#ffe047', irisTop: '#6b21a8', irisBot: '#f0abfc', orb: 0x5ce1ff },
  sky:      { fur: '#7dd3fc', shade: '#0284c7', muzzle: '#e8f8ff', ear: '#ff9ec7', hair: '#facc15', jacket: '#be123c', trim: '#ffe047', cuff: '#fb7185', boot: '#f59e0b', sole: '#1e293b', scarf: '#ffe047', irisTop: '#9a3412', irisBot: '#fde047', orb: 0xff7096 },
  mint:     { fur: '#6ee7b7', shade: '#059669', muzzle: '#e6fff5', ear: '#ff9ec7', hair: '#8b5cf6', jacket: '#7e22ce', trim: '#fde047', cuff: '#34d399', boot: '#0284c7', sole: '#0f172a', scarf: '#ff5e3a', irisTop: '#581c87', irisBot: '#c084fc', orb: 0xffe047 },
  gold:     { fur: '#ffd84d', shade: '#d97706', muzzle: '#fff8d6', ear: '#ff8ab5', hair: '#ff4d94', jacket: '#0f172a', trim: '#ffe84d', cuff: '#ff4d94', boot: '#dc2626', sole: '#ffe047', scarf: '#ff2e63', irisTop: '#0e7490', irisBot: '#67e8f9', orb: 0xff4d94 }
});

const DIRT_COORDS = Object.freeze([[-0.22, 0.56, 0.36], [0.24, 0.48, 0.35], [-0.26, 1.16, 0.44], [0.24, 1.12, 0.43]]);
const POOP_SLOTS = Object.freeze([[-1.12, 0.0, 0.56], [1.14, 0.0, 0.58], [-1.30, 0.0, -0.18]]);

function markZone(obj, role) { obj.traverse((ch) => { if (!ch.userData?.isOutline) ch.userData.hitRole = role; }); }

function makeHeadFurTex(THREE, pal) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, pal.fur); g.addColorStop(0.68, pal.fur); g.addColorStop(1, pal.shade);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = pal.shade; ctx.globalAlpha = 0.72;
  // Wyraziste tygrysie/bohaterskie paski po bokach
  [[40, 120, 26, 9], [46, 144, 22, 8], [216, 120, 26, 9], [210, 144, 22, 8]].forEach(([x, y, rx, ry]) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); });
  // Urocza ciepła poświata na policzkach
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(128, 72, 68, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function makeJacketTex(THREE, pal) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = pal.jacket; ctx.fillRect(0, 0, 256, 256);
  // Centralny pas koszulki z kołnierzykiem + złote lampasy kurtki!
  ctx.fillStyle = pal.muzzle; ctx.fillRect(104, 0, 48, 256);
  ctx.fillStyle = pal.trim; ctx.fillRect(94, 0, 10, 256); ctx.fillRect(152, 0, 10, 256);
  // Złoty emblemat gwiazdy na piersi
  ctx.save(); ctx.translate(128, 108); ctx.fillStyle = pal.trim; ctx.strokeStyle = '#090d1f'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) { const r = i % 2 === 0 ? 18 : 8; const a = (Math.PI * i) / 5 - Math.PI / 2; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function makeEyeTex(THREE, pal) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 128);
  // Gruba tęczówka gradientowa Supercell
  const ig = ctx.createLinearGradient(0, 18, 0, 114);
  ig.addColorStop(0, pal.irisTop); ig.addColorStop(0.55, pal.irisBot); ig.addColorStop(1, '#ffffff');
  ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(64, 68, 43, 47, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = '#090d1f'; ctx.stroke();
  // Duża lśniąca źrenica
  ctx.fillStyle = '#0d1026'; ctx.beginPath(); ctx.ellipse(64, 66, 26, 31, 0, 0, Math.PI * 2); ctx.fill();
  // Podwójny kryształowy blik
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(47, 46, 13, 15, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(82, 84, 7.5, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function createStarEmblem(THREE, color = 0xffe047, sc = 1) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) { const r = (i % 2 === 0 ? 0.115 : 0.055) * sc; const a = (Math.PI * i) / 5 + Math.PI / 2; if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
  geo.center();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: 0xc98a00, emissiveIntensity: 0.35, roughness: 0.22, metalness: 0.28 }));
}

function buildFloatingOrb(THREE, toonMap, colorHex, isRight = false) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 1), new THREE.MeshToonMaterial({ color: colorHex, gradientMap: toonMap }));
  body.scale.set(1.05, 1.0, 0.92); body.add(addToonOutline(THREE, body.geometry, 1.12, INK));
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0xffe84d }));
  crown.position.set(isRight ? -0.05 : 0.05, 0.16, 0); crown.rotation.z = isRight ? 0.35 : -0.35;
  const eyeM = new THREE.MeshBasicMaterial({ color: INK });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eyeM); e1.position.set(-0.045, 0.015, 0.125);
  const e2 = e1.clone(); e2.position.x = 0.045;
  g.add(body, crown, e1, e2); g.userData.bodyMat = body.material;
  return g;
}

function buildBoot(THREE, mats, isRight = false) {
  const g = new THREE.Group();
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.20, 12), mats.bootLeg);
  leg.position.y = 0.26; leg.add(addToonOutline(THREE, leg.geometry, 1.08, INK));
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 8, 16), mats.cuff);
  cuff.rotation.x = Math.PI * 0.5; cuff.position.y = 0.18; cuff.add(addToonOutline(THREE, cuff.geometry, 1.08, INK));
  const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.14, 8, 12), mats.boot);
  boot.rotation.x = Math.PI * 0.5; boot.position.set(0, 0.105, 0.065); boot.castShadow = true; boot.add(addToonOutline(THREE, boot.geometry, 1.09, INK));
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.142, 0.055, 16), mats.sole);
  sole.scale.set(0.95, 1, 1.38); sole.position.set(0, 0.028, 0.06);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), mats.muzzle);
  toe.scale.set(1.0, 0.65, 0.72); toe.position.set(0, 0.09, 0.165);
  g.add(sole, boot, toe, cuff, leg);
  g.rotation.y = isRight ? -0.22 : 0.22;
  return g;
}

function buildHeroGloveArm(THREE, mats, isRight = false) {
  const pivot = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.20, 8, 12), mats.jacketSolid);
  sleeve.position.set(isRight ? 0.08 : -0.05, isRight ? 0.10 : -0.09, 0.04);
  sleeve.rotation.z = isRight ? -0.78 : 0.56; sleeve.rotation.x = isRight ? -0.15 : 0;
  sleeve.castShadow = true; sleeve.add(addToonOutline(THREE, sleeve.geometry, 1.09, INK));

  const wrist = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.036, 8, 16), mats.cuff);
  wrist.position.set(isRight ? 0.175 : -0.115, isRight ? 0.20 : -0.19, 0.075);
  wrist.rotation.z = isRight ? -0.78 : 0.56; wrist.rotation.x = Math.PI * 0.5;
  wrist.add(addToonOutline(THREE, wrist.geometry, 1.09, INK));

  // Wielka, wyrazista rękawica Brawlera z kciukiem!
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), mats.muzzle);
  glove.position.set(isRight ? 0.23 : -0.15, isRight ? 0.265 : -0.245, 0.10);
  glove.scale.set(1.06, 1.02, 0.96); glove.castShadow = true; glove.add(addToonOutline(THREE, glove.geometry, 1.09, INK));
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), mats.muzzle);
  thumb.position.set(isRight ? -0.095 : 0.095, 0.02, 0.06); glove.add(thumb);
  pivot.add(sleeve, wrist, glove);
  return pivot;
}

function buildSpeciesParts(THREE, species, mats, toonMap) {
  const earsGroup = new THREE.Group(); const tailGroup = new THREE.Group();
  if (species === 'bunny') {
    [-0.31, 0.31].forEach((x, idx) => {
      const h = new THREE.Group(); h.position.set(x, 0.36, -0.02); h.rotation.z = x < 0 ? 0.24 : -0.38;
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.46, 8, 12), mats.solid); ear.position.y = 0.27; ear.castShadow = true; ear.add(addToonOutline(THREE, ear.geometry, 1.08, INK));
      const inn = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 8), mats.ear); inn.position.set(0, 0.26, 0.07);
      h.add(ear, inn); if (idx === 1) h.rotation.x = 0.22; earsGroup.add(h);
    });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mats.muzzle); puff.position.set(0, 0.06, -0.14); puff.add(addToonOutline(THREE, puff.geometry, 1.08, INK)); tailGroup.add(puff);
  } else if (species === 'dragon') {
    const hornM = new THREE.MeshToonMaterial({ color: 0xffe047, gradientMap: toonMap });
    [-0.31, 0.31].forEach((x) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 12), hornM);
      horn.position.set(x, 0.43, -0.03); horn.rotation.z = x < 0 ? 0.42 : -0.42; horn.add(addToonOutline(THREE, horn.geometry, 1.09, INK)); earsGroup.add(horn);
    });
    for (let i = 0; i < 3; i += 1) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.125 - i * 0.025, 10, 8), mats.shade); s.position.set(0, 0.05 + i * 0.09, -0.14 - i * 0.16); s.add(addToonOutline(THREE, s.geometry, 1.09, INK)); tailGroup.add(s); }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), hornM); tip.position.set(0, 0.26, -0.60); tip.rotation.x = -Math.PI * 0.45; tailGroup.add(tip);
  } else {
    const isFox = species === 'fox'; const h = isFox ? 0.50 : 0.41; const rad = isFox ? 0.195 : 0.19;
    [-0.36, 0.36].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 14), mats.solid);
      ear.position.set(x, 0.37 + (isFox ? 0.05 : 0), -0.01); ear.rotation.z = x < 0 ? 0.44 : -0.44; ear.castShadow = true; ear.add(addToonOutline(THREE, ear.geometry, 1.08, INK));
      const inn = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.58, h * 0.66, 10), mats.ear); inn.position.set(0, -0.02, 0.072); ear.add(inn);
      if (isFox) { const tip = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.46, h * 0.34, 10), mats.shade); tip.position.y = h * 0.34; ear.add(tip); }
      earsGroup.add(ear);
    });
    for (let i = 0; i < 4; i += 1) {
      const r = isFox ? (0.14 + (i === 1 ? 0.06 : 0)) : 0.088;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i === 3 ? mats.muzzle : mats.shade);
      seg.position.set(0, 0.06 + i * 0.13, -0.14 - i * 0.14 + (i === 3 ? 0.08 : 0)); seg.add(addToonOutline(THREE, seg.geometry, 1.09, INK)); tailGroup.add(seg);
    }
  }
  markZone(earsGroup, 'pet_ears'); markZone(tailGroup, 'pet_belly');
  return { earsGroup, tailGroup };
}

function buildPoopMesh(THREE, toonMap) {
  const g = new THREE.Group(); const pMat = new THREE.MeshToonMaterial({ color: 0x85512c, gradientMap: toonMap });
  const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.06, 10, 18), pMat); t1.rotation.x = Math.PI * 0.5; t1.position.y = 0.06;
  const t2 = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.05, 10, 16), pMat); t2.rotation.x = Math.PI * 0.5; t2.position.y = 0.14;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 12), pMat); tip.position.y = 0.23;
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff }); const eyeB = new THREE.MeshBasicMaterial({ color: INK });
  [-0.042, 0.042].forEach((ex) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeW); e.position.set(ex, 0.14, 0.11); const p = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeB); p.position.set(ex, 0.14, 0.13); g.add(e, p); });
  const flies = []; const flyM = new THREE.MeshBasicMaterial({ color: INK }); const wingM = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 3; i += 1) { const fg = new THREE.Group(); fg.add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), flyM)); const fw = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 4), wingM); fw.scale.set(1.6, 0.3, 0.7); fw.position.y = 0.02; fg.add(fw); g.add(fg); flies.push(fg); }
  g.add(t1, t2, tip); g.userData.flies = flies; markZone(g, 'poop'); return g;
}

export function createThreePet(viewport) {
  const { THREE, turntableGroup } = viewport;
  const toonMap = getToonGradientMap(THREE);
  const petRoot = new THREE.Group(); turntableGroup.add(petRoot);
  const motionGroup = new THREE.Group(); petRoot.add(motionGroup);

  // Cień kontaktowy pod butami na podeście (daje poczucie wagi postaci!)
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.66, 28), new THREE.MeshBasicMaterial({ color: 0x09061a, transparent: true, opacity: 0.36, depthWrite: false }));
  shadowDisc.rotation.x = -Math.PI * 0.5; shadowDisc.position.y = 0.014; petRoot.add(shadowDisc);

  const defPal = HERO_STYLES.cream;
  const mats = {
    headFur: new THREE.MeshToonMaterial({ map: makeHeadFurTex(THREE, defPal), gradientMap: toonMap }),
    jacket: new THREE.MeshToonMaterial({ map: makeJacketTex(THREE, defPal), gradientMap: toonMap }),
    jacketSolid: new THREE.MeshToonMaterial({ color: defPal.jacket, gradientMap: toonMap }),
    solid: new THREE.MeshToonMaterial({ color: defPal.fur, gradientMap: toonMap }),
    muzzle: new THREE.MeshToonMaterial({ color: defPal.muzzle, gradientMap: toonMap }),
    shade: new THREE.MeshToonMaterial({ color: defPal.shade, gradientMap: toonMap }),
    ear: new THREE.MeshToonMaterial({ color: defPal.ear, gradientMap: toonMap }),
    hair: new THREE.MeshToonMaterial({ color: defPal.hair, gradientMap: toonMap }),
    scarf: new THREE.MeshToonMaterial({ color: defPal.scarf, gradientMap: toonMap }),
    cuff: new THREE.MeshToonMaterial({ color: defPal.cuff, gradientMap: toonMap }),
    boot: new THREE.MeshToonMaterial({ color: defPal.boot, gradientMap: toonMap }),
    bootLeg: new THREE.MeshToonMaterial({ color: defPal.sole, gradientMap: toonMap }),
    sole: new THREE.MeshToonMaterial({ color: defPal.sole, gradientMap: toonMap }),
    belt: new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonMap }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffe047, emissive: 0xc27800, emissiveIntensity: 0.32, roughness: 0.22, metalness: 0.35 }),
    eye: new THREE.MeshBasicMaterial({ map: makeEyeTex(THREE, defPal) }),
    nose: new THREE.MeshToonMaterial({ color: 0xff528b, gradientMap: toonMap }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x7a1235 }),
    bandaid: new THREE.MeshToonMaterial({ color: 0xffe3b3, gradientMap: toonMap }),
    dirt: new THREE.MeshToonMaterial({ color: 0x785032, gradientMap: toonMap })
  };

  // --- Masywne buty Brawlera (stoją stabilnie na y = 0.0!) ---
  const bootL = buildBoot(THREE, mats, false); bootL.position.set(-0.22, 0.0, 0.02);
  const bootR = buildBoot(THREE, mats, true); bootR.position.set(0.22, 0.0, -0.04);
  motionGroup.add(bootL, bootR);

  // --- Zgrabny tors w kurtce bohatera + Wielki Pas z Gwiazdą + Szalik ---
  const bodyGroup = new THREE.Group(); bodyGroup.position.y = 0.62; motionGroup.add(bodyGroup);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.56, 22), mats.jacket);
  torso.position.y = 0.02; torso.castShadow = true; torso.add(addToonOutline(THREE, torso.geometry, 1.06, INK));
  bodyGroup.add(torso);

  const beltBand = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.064, 10, 26), mats.belt);
  beltBand.rotation.x = Math.PI * 0.5; beltBand.position.y = -0.18; beltBand.add(addToonOutline(THREE, beltBand.geometry, 1.06, INK));
  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.055, 18), mats.gold);
  buckle.rotation.x = Math.PI * 0.5; buckle.position.set(0, -0.18, 0.35); buckle.add(addToonOutline(THREE, buckle.geometry, 1.09, INK));
  const buckleStar = createStarEmblem(THREE, 0xfff05c, 1.0); buckleStar.position.set(0, -0.18, 0.39);
  bodyGroup.add(beltBand, buckle, buckleStar);

  // Dwukolorowy kołnierz/szalik bohatera powiewający za plecami
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 10, 24), mats.scarf);
  scarfRing.rotation.x = Math.PI * 0.5; scarfRing.position.y = 0.30; scarfRing.add(addToonOutline(THREE, scarfRing.geometry, 1.07, INK));
  const scarfTail1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.045), mats.scarf);
  scarfTail1.position.set(-0.20, 0.14, -0.34); scarfTail1.rotation.set(0.55, 0.25, 0.38); scarfTail1.add(addToonOutline(THREE, scarfTail1.geometry, 1.09, INK));
  bodyGroup.add(scarfRing, scarfTail1);
  markZone(bodyGroup, 'pet_belly');

  // --- Ogromne rękawice Brawlera ---
  const pawL = buildHeroGloveArm(THREE, mats, false); pawL.position.set(-0.34, 0.72, 0.04); markZone(pawL, 'pet_belly');
  const pawR = buildHeroGloveArm(THREE, mats, true); pawR.position.set(0.34, 0.75, 0.06); markZone(pawR, 'pet_belly');
  motionGroup.add(pawL, pawR);

  // --- Główka Brawlera (kępki policzków + grzywka + wystający pyszczek + oczy HD + plasterek!) ---
  const headGroup = new THREE.Group(); headGroup.position.y = 1.32; motionGroup.add(headGroup);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.47, 28, 24), mats.headFur);
  skull.scale.set(1.14, 0.96, 0.96); skull.castShadow = true; skull.add(addToonOutline(THREE, skull.geometry, 1.052, INK));
  headGroup.add(skull);

  // Kępki na policzkach (tworzą wyrazistą kocią sylwetkę zamiast piłki!)
  [-1, 1].forEach((s) => {
    [[-0.04, 0.28], [-0.15, 0.56]].forEach(([yOff, rotZ]) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 8), mats.solid);
      tuft.position.set(s * 0.52, yOff, 0.04); tuft.rotation.z = s * (-Math.PI * 0.5 + rotZ * 0.45);
      tuft.add(addToonOutline(THREE, tuft.geometry, 1.09, INK)); headGroup.add(tuft);
    });
  });

  // Stylowa grzywka bohatera na czole (Brawl Stars hair tuft!)
  const hairGroup = new THREE.Group(); hairGroup.position.set(-0.04, 0.34, 0.34);
  [[-0.10, 0.02, 0.14, 0.28, 0.48], [0.06, 0.05, 0.16, 0.34, 0.18], [0.20, -0.02, 0.12, 0.24, -0.22]].forEach(([x, y, r, h, rz]) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), mats.hair);
    sp.position.set(x, y, 0.02); sp.rotation.set(0.48, 0, rz); sp.add(addToonOutline(THREE, sp.geometry, 1.1, INK)); hairGroup.add(sp);
  });
  headGroup.add(hairGroup);

  // Oczy HD + grube skośne brwi (charakter!)
  const eyes = [];
  [-0.195, 0.195].forEach((ex) => {
    const eg = new THREE.Group(); eg.position.set(ex, 0.02, 0.41);
    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 16), mats.eye);
    disc.scale.set(0.95, 1.12, 0.38); disc.rotation.y = Math.PI * 0.5;
    // Gruba górna rzęsa/kreska + skośna brew
    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: INK }));
    lash.position.set(0, 0.135, 0.025); lash.rotation.z = ex < 0 ? -0.14 : 0.14;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.solid);
    lid.scale.set(1.0, 1.12, 0.55); lid.rotation.x = -1.28;
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.12, 4, 8), mats.hair);
    brow.rotation.z = Math.PI * 0.5 + (ex < 0 ? -0.22 : 0.22); brow.position.set(0, 0.195, 0.04); brow.add(addToonOutline(THREE, brow.geometry, 1.14, INK));
    eg.add(disc, lash, lid, brow); headGroup.add(eg); eyes.push({ group: eg, pupilGroup: disc, lid, brow });
  });

  // Wystający 3D pyszczek + nosek + pewny siebie uśmiech + plasterek Shelly!
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 12), mats.muzzle);
  muzzle.scale.set(1.32, 0.76, 0.65); muzzle.position.set(0, -0.135, 0.425); muzzle.add(addToonOutline(THREE, muzzle.geometry, 1.07, INK));
  headGroup.add(muzzle);

  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.055, 0.02), mats.bandaid);
  patch.position.set(0.32, -0.09, 0.375); patch.rotation.set(0.1, 0.68, -0.35); patch.add(addToonOutline(THREE, patch.geometry, 1.12, INK));
  headGroup.add(patch);

  const smileGroup = new THREE.Group(); smileGroup.position.set(0, -0.155, 0.53);
  const smileMat = new THREE.MeshBasicMaterial({ color: INK });
  [-0.046, 0.046].forEach((sx) => { const a = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.015, 8, 12, Math.PI), smileMat); a.rotation.z = Math.PI; a.position.x = sx; smileGroup.add(a); });
  const openMouth = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), mats.mouth); openMouth.scale.set(1.12, 1.15, 0.5); openMouth.position.set(0, -0.16, 0.52); openMouth.visible = false;
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mats.ear); tongue.scale.set(1.0, 0.55, 0.6); tongue.position.set(0, -0.05, 0.05); openMouth.add(tongue);
  headGroup.add(smileGroup, openMouth); markZone(headGroup, 'pet_head');

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), mats.nose); nose.scale.set(1.28, 0.86, 0.82); nose.position.set(0, -0.075, 0.545);
  const noseHit = new THREE.Mesh(new THREE.SphereGeometry(0.145, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); noseHit.position.set(0, -0.075, 0.54);
  markZone(nose, 'pet_nose'); markZone(noseHit, 'pet_nose'); headGroup.add(nose, noseHit);

  const speciesEarsAnchor = new THREE.Group(); headGroup.add(speciesEarsAnchor);
  const speciesTailAnchor = new THREE.Group(); speciesTailAnchor.position.set(0, -0.14, -0.30); bodyGroup.add(speciesTailAnchor);

  // 2 Pływające 3D orby-duszkowe po bokach Mruczka (jak nutki Melodie ze Screenu 4!)
  const orbL = buildFloatingOrb(THREE, toonMap, defPal.orb, false); orbL.position.set(-1.02, 1.44, 0.14);
  const orbR = buildFloatingOrb(THREE, toonMap, 0xffe047, true); orbR.position.set(1.02, 1.56, 0.10);
  petRoot.add(orbL, orbR);

  const dirtMeshes = DIRT_COORDS.map(([x, y, z], idx) => { const dm = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.dirt); dm.scale.set(1.25, 0.85, 0.4); dm.position.set(x, y, z); dm.rotation.z = idx * 0.6; dm.visible = false; motionGroup.add(dm); return dm; });
  const poopGroup = new THREE.Group(); turntableGroup.add(poopGroup);
  const poopPool = POOP_SLOTS.map(([x, y, z]) => { const pm = buildPoopMesh(THREE, toonMap); pm.position.set(x, y, z); pm.visible = false; poopGroup.add(pm); return pm; });

  const sockets = { hat: new THREE.Group(), face: new THREE.Group(), back: new THREE.Group(), hand: new THREE.Group(), mouth: new THREE.Group(), aura: new THREE.Group() };
  sockets.hat.position.set(0, 0.43, -0.02); headGroup.add(sockets.hat);
  sockets.face.position.set(0, 0.02, 0.48); headGroup.add(sockets.face);
  sockets.mouth.position.set(0, -0.16, 0.56); headGroup.add(sockets.mouth);
  sockets.back.position.set(0, 0.12, -0.32); bodyGroup.add(sockets.back);
  sockets.hand.position.set(0.26, 0.30, 0.12); pawR.add(sockets.hand);
  sockets.aura.position.set(0, 0.04, 0); petRoot.add(sockets.aura);

  let currentSpecies = ''; let currentFur = ''; let fatFactor = 0.2; let isSleeping = false; let isTired = false;

  const syncState = (pet) => {
    if (!pet) return;
    const furKey = HERO_STYLES[pet.furColor] ? pet.furColor : 'cream';
    if (furKey !== currentFur) {
      currentFur = furKey; const p = HERO_STYLES[furKey];
      mats.headFur.map?.dispose(); mats.headFur.map = makeHeadFurTex(THREE, p); mats.headFur.needsUpdate = true;
      mats.jacket.map?.dispose(); mats.jacket.map = makeJacketTex(THREE, p); mats.jacket.needsUpdate = true;
      mats.eye.map?.dispose(); mats.eye.map = makeEyeTex(THREE, p); mats.eye.needsUpdate = true;
      mats.jacketSolid.color.set(p.jacket); mats.solid.color.set(p.fur); mats.muzzle.color.set(p.muzzle);
      mats.shade.color.set(p.shade); mats.ear.color.set(p.ear); mats.hair.color.set(p.hair);
      mats.scarf.color.set(p.scarf); mats.cuff.color.set(p.cuff); mats.boot.color.set(p.boot);
      mats.bootLeg.color.set(p.sole); mats.sole.color.set(p.sole);
      orbL.userData.bodyMat.color.setHex(p.orb);
    }
    const sp = ['cat', 'bunny', 'fox', 'dragon'].includes(pet.species) ? pet.species : 'cat';
    if (sp !== currentSpecies) {
      currentSpecies = sp; disposeObject3D(speciesEarsAnchor); speciesEarsAnchor.clear(); disposeObject3D(speciesTailAnchor); speciesTailAnchor.clear();
      const parts = buildSpeciesParts(THREE, sp, mats, toonMap); speciesEarsAnchor.add(parts.earsGroup); speciesTailAnchor.add(parts.tailGroup);
    }
    const chubR = clamp(pet.chubbiness ?? 28, 0, 100, 28) / 100;
    const kgR = clamp(((pet.weightKg ?? 4) - 4) / 8, 0, 1, 0);
    fatFactor = Math.max(chubR, kgR); isSleeping = Boolean(pet.isSleeping); isTired = !isSleeping && (pet.energy ?? 90) < 42;
    const dirt = Math.round(clamp(pet.dirtSpots || 0, 0, 4, 0)); dirtMeshes.forEach((m, i) => { m.visible = i < dirt; });
    const poops = Math.round(clamp(pet.poopCount || 0, 0, 3, 0)); poopPool.forEach((p, i) => { p.visible = i < poops; });
  };

  const update = (dt, t, fx = {}) => {
    const breathe = Math.sin(t * (isSleeping ? 1.7 : 3.2));
    const bodyWidth = 1 + fatFactor * 0.14;
    bodyGroup.scale.set(bodyWidth * (fx.squashX || 1), (1 + fatFactor * 0.03 + breathe * 0.024) * (fx.squashY || 1), 1 + fatFactor * 0.12);
    headGroup.scale.setScalar(1 + fatFactor * 0.025);
    headGroup.position.y = 1.31 + breathe * 0.028;
    headGroup.rotation.x = fx.headPitch || 0;
    headGroup.rotation.y = -0.10 + (fx.shakeNo || 0) + (fx.headYaw || 0);
    headGroup.rotation.z = Math.sin(t * 1.6) * 0.04 + (fx.headRoll || 0);
    speciesEarsAnchor.rotation.z = fx.earWiggle || 0;
    speciesEarsAnchor.scale.y = 1 + Math.abs(fx.earWiggle || 0) * 0.35;

    motionGroup.position.set(fx.dx || 0, fx.dy || 0, fx.dz || 0);
    motionGroup.rotation.set(fx.rotX || 0, 0.16 + (fx.rotY || 0), (fx.rotZ || 0) + (fatFactor > 0.65 && !isSleeping ? Math.sin(t * 3.0) * 0.03 : 0));
    shadowDisc.scale.setScalar(clamp(1 - (fx.dy || 0) * 0.25, 0.55, 1.05, 1));

    pawL.position.set(-0.34 * bodyWidth, 0.72 + breathe * 0.02, 0.04);
    pawR.position.set(0.34 * bodyWidth, 0.75 + breathe * 0.025, 0.06);
    pawR.rotation.z = isSleeping ? -0.58 : (fx.excited ? Math.sin(t * 16) * 0.36 : Math.sin(t * 3.0) * 0.11);
    pawL.rotation.z = fx.excited ? -Math.sin(t * 16) * 0.32 : Math.sin(t * 2.4) * 0.06;
    speciesTailAnchor.rotation.y = Math.sin(t * (isSleeping ? 1.2 : 4.6)) * 0.38;

    // Pływające 3D orby jak u Melodie (Screen 4!)
    orbL.position.set(-0.98 - Math.cos(t * 1.6) * 0.08, 1.44 + Math.sin(t * 2.8) * 0.14, 0.14 + Math.sin(t * 1.4) * 0.12);
    orbL.rotation.y = 0.35 + Math.sin(t * 1.8) * 0.2;
    orbR.position.set(0.98 + Math.cos(t * 1.9) * 0.08, 1.56 + Math.sin(t * 2.5 + 1.4) * 0.14, 0.10 + Math.cos(t * 1.5) * 0.12);
    orbR.rotation.y = -0.35 + Math.sin(t * 1.7 + 1) * 0.2;

    const autoBlink = (t % 4.2) > 4.06;
    const lookX = clamp(fx.lookX || 0, -0.02, 0.02, 0); const lookY = clamp(fx.lookY || 0, -0.02, 0.02, 0);
    eyes.forEach((eye, idx) => {
      eye.pupilGroup.position.set(isSleeping ? 0 : lookX, isSleeping ? 0 : lookY, 0);
      const closed = isSleeping || autoBlink || Boolean(fx.happySquint) || (Boolean(fx.winkRight) && idx === 1);
      eye.lid.rotation.x += ((closed ? 0.16 : (isTired ? -0.68 : -1.28)) - eye.lid.rotation.x) * Math.min(1, dt * 18);
    });

    const chewing = (fx.chewTimer || 0) > 0; const showOpen = Boolean(fx.mouthOpen) || chewing;
    smileGroup.visible = !showOpen; openMouth.visible = showOpen;
    if (chewing) { const m = 0.65 + Math.abs(Math.sin(t * 24)) * 0.55; openMouth.scale.set(1.05 * m, 1.15 * m, 0.5); } else if (showOpen) openMouth.scale.set(1.15, 1.22, 0.5);

    poopPool.forEach((pm, pIdx) => { if (!pm.visible) return; pm.userData.flies.forEach((fly, fIdx) => { const a = t * (4.0 + fIdx * 1.1) + pIdx * 1.7 + fIdx * 2.1; fly.position.set(Math.cos(a) * (0.18 + fIdx * 0.04), 0.34 + Math.sin(a * 1.6) * 0.08 + fIdx * 0.04, Math.sin(a) * (0.18 + fIdx * 0.04)); }); });
  };

  return { petRoot, motionGroup, bodyGroup, headGroup, sockets, syncState, update, getMouthWorldPos() { const v = new THREE.Vector3(); sockets.mouth.getWorldPosition(v); return v; } };
}
