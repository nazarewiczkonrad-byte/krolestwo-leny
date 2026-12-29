/**
 * Królestwo Leny — 3D Arena Brawl Stars, Podest Bohatera, Pokoje, Ogródek i Dekoracje (v8.0)
 * Krok 2 | Zgodny w 100% z ID pokoi, ogródka, mebelków i towarzyszy z v7.21
 */

import { clamp } from './storage.js';
import { addToonOutline, disposeObject3D } from './three_engine.js';

const BG_PRESETS = Object.freeze({
  play_day:     ['#1b6ee0', '#4eb8ff', '#a8e9ff', '#ffe999'],
  play_sunset:  ['#2a185e', '#943c7a', '#f28b63', '#ffd485'],
  play_night:   ['#090d2b', '#172359', '#2b3e82', '#6482d6'],
  kitchen:      ['#5b327a', '#b5566c', '#f5a962', '#ffe7a6'],
  bath:         ['#0c4f78', '#1f91b8', '#6be0f0', '#d4fbff'],
  sleep_awake:  ['#26245c', '#4b4594', '#7e6ec7', '#c5b8ff'],
  sleep_asleep: ['#080a1f', '#151942', '#23285e', '#3c4080']
});

const ROOM_RING_COLORS = Object.freeze({
  lavender: 0x9b7cff, sakura: 0xff7eb9, sky: 0x4fd2ff, mint: 0x4df0b5, royal: 0xffcf4d
});

const PLANT_HEX = Object.freeze({
  star_rose: 0xff69b4, crystal_lotus: 0x5ce8ff, rainbow_sunflower: 0xffd53d, space_cactus: 0xb788ff
});

function markRole(obj, role, extra = null) {
  obj.traverse((ch) => {
    if (!ch.userData?.isOutline) {
      ch.userData.hitRole = role;
      if (extra) ch.userData.hitExtra = extra;
    }
  });
}

function makeBackdropTexture(canvas, colors, starburst = true) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width; const h = canvas.height;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, colors[0]); g.addColorStop(0.42, colors[1]);
  g.addColorStop(0.76, colors[2]); g.addColorStop(1, colors[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  if (starburst) {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.52);
    ctx.fillStyle = 'rgba(255,255,255,0.065)';
    for (let i = 0; i < 16; i += 1) {
      const a0 = (Math.PI * 2 * i) / 16;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, w * 0.6, a0, a0 + Math.PI / 16); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function makeBallTexture(THREE) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const stripes = ['#ff6ba8', '#ffe45e', '#4ec5ff', '#ffffff', '#ff6ba8', '#73eb9e'];
  const sw = c.width / stripes.length;
  stripes.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(i * sw, 0, sw + 1, c.height); });
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, 16); ctx.fillRect(0, c.height - 16, c.width, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGardenMesh(THREE) {
  const root = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0xd97343, roughness: 0.55 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xeb8854, roughness: 0.5 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.28, 16), potMat);
  pot.position.y = 0.14; pot.castShadow = true; pot.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.07, 16), rimMat);
  rim.position.y = 0.27; rim.castShadow = true;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 14), new THREE.MeshStandardMaterial({ color: 0x4f3422, roughness: 0.9 }));
  soil.position.y = 0.295;
  root.add(pot, rim, soil);

  const plantDyn = new THREE.Group();
  plantDyn.position.y = 0.30;
  root.add(plantDyn);

  const dropMat = new THREE.MeshStandardMaterial({ color: 0x4ce0ff, emissive: 0x1680b8, emissiveIntensity: 0.5, roughness: 0.18 });
  const waterBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 1), dropMat);
  waterBadge.scale.set(0.75, 1.25, 0.75);
  waterBadge.position.set(0.22, 0.68, 0.1);
  root.add(waterBadge);

  let lastKey = '';
  const sync = (plant) => {
    const stage = Math.round(clamp(plant?.stage, 0, 3, 0));
    const sp = plant?.species || 'star_rose';
    waterBadge.visible = (plant?.waterDrops || 0) > 0;
    const key = `${sp}|${stage}`;
    if (key === lastKey) return;
    lastKey = key;
    disposeObject3D(plantDyn);
    plantDyn.clear();

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x49de80, roughness: 0.42 });
    const flowerMat = new THREE.MeshStandardMaterial({ color: PLANT_HEX[sp] || 0xff69b4, emissive: PLANT_HEX[sp] || 0xff69b4, emissiveIntensity: 0.22, roughness: 0.35 });
    const stemH = 0.14 + stage * 0.12;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, stemH, 10), leafMat);
    stem.position.y = stemH * 0.5; stem.castShadow = true;
    plantDyn.add(stem);

    if (stage >= 1) {
      [-1, 1].forEach((s) => {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), leafMat);
        leaf.scale.set(1.5, 0.35, 0.75); leaf.position.set(s * 0.10, stemH * 0.55, 0);
        leaf.rotation.z = s * 0.45; plantDyn.add(leaf);
      });
    }
    if (stage === 2) {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), flowerMat);
      bud.position.y = stemH + 0.05; bud.castShadow = true; plantDyn.add(bud);
    } else if (stage >= 3) {
      const head = new THREE.Group(); head.position.y = stemH + 0.07;
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI * 2 * i) / 6;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), flowerMat);
        p.scale.set(1.2, 0.7, 0.9); p.position.set(Math.cos(a) * 0.10, Math.sin(a) * 0.10, 0.02);
        head.add(p);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xd99b00, emissiveIntensity: 0.3 }));
      center.position.z = 0.04; head.add(center);
      plantDyn.add(head);
    }
    markRole(root, 'plant');
  };

  markRole(root, 'plant');
  return { root, plantDyn, waterBadge, sync };
}

function buildDecorMesh(THREE, id) {
  const g = new THREE.Group();
  const mat = (col, rough = 0.5, em = 0x000000) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, emissive: em, emissiveIntensity: em ? 0.35 : 0 });
  if (id === 'decor_pillow') {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mat(0xff80c2, 0.65));
    p.scale.set(1.25, 0.55, 0.95); p.position.y = 0.13; p.castShadow = true;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat(0xffe46b, 0.35));
    star.position.set(0, 0.25, 0.12); g.add(p, star);
  } else if (id === 'decor_bear') {
    const bMat = mat(0xc9844e, 0.65);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bMat); body.position.y = 0.16; body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), bMat); head.position.y = 0.35; head.castShadow = true;
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bMat); e1.position.set(-0.09, 0.45, 0);
    const e2 = e1.clone(); e2.position.x = 0.09; g.add(body, head, e1, e2);
  } else if (id === 'decor_lamp') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.22, 12), mat(0x525d8a, 0.4)); base.position.y = 0.11;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.18, 0.20, 14), mat(0xffe066, 0.3, 0xffc42e)); shade.position.y = 0.30;
    g.add(base, shade);
  } else if (id === 'decor_shelf') {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.18), mat(0x965e3a, 0.6)); plank.position.y = 0.18;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.12), mat(0x4fc3ff, 0.4)); b1.position.set(-0.12, 0.28, 0);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.19, 0.12), mat(0xff7ea8, 0.4)); b2.position.set(0, 0.30, 0);
    const trophy = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat(0xffd645, 0.25, 0xd49600)); trophy.position.set(0.13, 0.28, 0);
    g.add(plank, b1, b2, trophy);
  } else if (id === 'decor_poster') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.40, 0.04), mat(0x273366, 0.45)); frame.position.y = 0.26;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), mat(0xffe059, 0.25, 0xd9a000)); star.position.set(0, 0.26, 0.04);
    g.add(frame, star);
  } else {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.16, 12), mat(0xc97044, 0.6)); pot.position.y = 0.08;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 1), mat(0x55de8c, 0.5)); bush.position.y = 0.24;
    g.add(pot, bush);
  }
  return g;
}

function buildCompanionMesh(THREE, compId) {
  const g = new THREE.Group();
  const mat = (col, r = 0.45) => new THREE.MeshStandardMaterial({ color: col, roughness: r });
  if (compId === 'comp_puppy') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat(0xf4be60)); body.scale.set(1.2, 0.9, 0.9);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mat(0xf4be60)); head.position.set(-0.14, 0.13, 0.05);
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mat(0xb8762c)); e1.scale.set(0.7, 1.5, 0.6); e1.position.set(-0.23, 0.13, 0.05);
    const e2 = e1.clone(); e2.position.set(-0.06, 0.13, 0.14);
    g.add(body, head, e1, e2);
  } else if (compId === 'comp_owl') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mat(0xf4f8ff)); body.scale.set(0.95, 1.2, 0.9);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 6), mat(0xffb742)); beak.rotation.x = Math.PI * 0.5; beak.position.set(0, 0.02, 0.16);
    g.add(body, beak);
  } else if (compId === 'comp_dragon') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat(0x5be3ab)); body.scale.set(1.25, 0.85, 0.85);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(0x5be3ab)); head.position.set(-0.15, 0.11, 0.04);
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), mat(0xffd75e)); wing.position.set(0.02, 0.14, -0.06); wing.rotation.z = -0.5;
    g.add(body, head, wing);
  } else if (compId === 'comp_butterfly') {
    const wMat = new THREE.MeshStandardMaterial({ color: 0x6cd8ff, emissive: 0x2682c4, emissiveIntensity: 0.35, roughness: 0.3 });
    const wL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), wMat); wL.scale.set(1.2, 0.9, 0.2); wL.position.x = -0.10;
    const wR = wL.clone(); wR.position.x = 0.10;
    g.add(wL, wR);
    g.userData.wings = [wL, wR];
  }
  return g;
}

export function createThreeStage(viewport) {
  const { THREE, scene, turntableGroup } = viewport;

  // 1. Kopuła Tła Brawl Stars (1 tekstura aktualizowana tylko przy zmianie motywu)
  const bgCanvas = document.createElement('canvas'); bgCanvas.width = 512; bgCanvas.height = 512;
  makeBackdropTexture(bgCanvas, BG_PRESETS.play_sunset, true);
  const bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 24, 18),
    new THREE.MeshBasicMaterial({ map: bgTex, side: THREE.BackSide, depthWrite: false })
  );
  scene.add(skyDome);

  // Pływające w tle 3D bryły / gwiazdki / świetliki (paralaksa Brawl Stars)
  const floatersGroup = new THREE.Group();
  const floaters = [];
  const floaterGeo = new THREE.OctahedronGeometry(0.16, 0);
  for (let i = 0; i < 14; i += 1) {
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0xffe478 : 0x80e8ff,
      emissive: i % 2 === 0 ? 0xd99b00 : 0x2288cc, emissiveIntensity: 0.45, roughness: 0.3
    });
    const m = new THREE.Mesh(floaterGeo, mat);
    const ang = (Math.PI * 2 * i) / 14; const rad = 5.4 + (i % 3) * 1.4;
    m.position.set(Math.cos(ang) * rad, 0.7 + (i % 4) * 0.9, -2.5 - Math.abs(Math.sin(ang)) * 3.8);
    m.scale.setScalar(0.55 + (i % 3) * 0.25);
    floaters.push({ mesh: m, baseY: m.position.y, speed: 0.8 + (i % 4) * 0.3, phase: i * 1.1 });
    floatersGroup.add(m);
  }
  scene.add(floatersGroup);

  // 2. 3D Podest Bohatera Brawl Stars (wewnątrz turntableGroup -> kręci się 360°!)
  const stageRoot = new THREE.Group();
  turntableGroup.add(stageRoot);

  const podiumTopMat = new THREE.MeshStandardMaterial({ color: 0x57c768, roughness: 0.58 });
  const podiumRimMat = new THREE.MeshStandardMaterial({ color: 0x3b356b, roughness: 0.42, metalness: 0.15 });
  const neonRingMat = new THREE.MeshStandardMaterial({ color: 0x9b7cff, emissive: 0x9b7cff, emissiveIntensity: 0.85, roughness: 0.2 });

  const podiumDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 2.08, 0.36, 36), podiumRimMat);
  podiumDisk.position.y = -0.18; podiumDisk.receiveShadow = true;
  podiumDisk.add(addToonOutline(THREE, podiumDisk.geometry, 1.03, 0x131629));

  const podiumSurface = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.82, 0.06, 36), podiumTopMat);
  podiumSurface.position.y = -0.02; podiumSurface.receiveShadow = true;

  const neonRing = new THREE.Mesh(new THREE.TorusGeometry(1.84, 0.055, 12, 48), neonRingMat);
  neonRing.rotation.x = Math.PI * 0.5; neonRing.position.y = -0.01;

  stageRoot.add(podiumDisk, podiumSurface, neonRing);

  // 3. Tęcza 3D (widoczna przy garden_rainbow lub po kąpieli)
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(0, 0.05, -2.8);
  [0xff6e91, 0xffd25a, 0x62eb9c, 0x5cc9ff].forEach((c, idx) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(2.6 - idx * 0.16, 0.07, 10, 40, Math.PI),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55 })
    );
    rainbowGroup.add(arc);
  });
  rainbowGroup.visible = false;
  scene.add(rainbowGroup);

  // 4. 3D Domek/Zamek na wyspie + Drzewko (widoczne w play)
  const islandProps = new THREE.Group();
  const houseGroup = new THREE.Group(); houseGroup.position.set(-2.35, -0.05, -1.65); houseGroup.rotation.y = 0.45;
  const houseWallMat = new THREE.MeshStandardMaterial({ color: 0xfff0db, roughness: 0.55 });
  const houseRoofMat = new THREE.MeshStandardMaterial({ color: 0xd96159, roughness: 0.45 });
  const houseWall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.85), houseWallMat); houseWall.position.y = 0.42; houseWall.castShadow = true;
  const houseRoof = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.72, 4), houseRoofMat); houseRoof.position.y = 1.20; houseRoof.rotation.y = Math.PI * 0.25; houseRoof.castShadow = true;
  const houseWin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe478, emissive: 0xffb830, emissiveIntensity: 0.6 }));
  houseWin.position.set(0, 0.48, 0.42);
  houseGroup.add(houseWall, houseRoof, houseWin);

  const treeGroup = new THREE.Group(); treeGroup.position.set(2.45, -0.05, -1.75);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0x734a35, roughness: 0.8 })); trunk.position.y = 0.47;
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: 0.55 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), crownMat); c1.position.y = 1.15;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), crownMat); c2.position.set(-0.30, 0.98, 0.12);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), crownMat); c3.position.set(0.30, 0.98, -0.08);
  treeGroup.add(trunk, c1, c2, c3);
  islandProps.add(houseGroup, treeGroup);
  scene.add(islandProps);

  // 5. 3D Ogródek, Skrzynia, Piłka, Prysznic+Gąbka, Lampka, Mebelki, Towarzysz, Spadająca Gwiazda
  const garden = buildGardenMesh(THREE);
  garden.root.position.set(1.38, 0.0, 0.25);
  stageRoot.add(garden.root);

  const chestGroup = new THREE.Group(); chestGroup.position.set(-1.35, 0.0, 0.35); chestGroup.rotation.y = 0.4;
  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.30, 0.34), new THREE.MeshStandardMaterial({ color: 0xb05c2b, roughness: 0.5 })); chestBox.position.y = 0.15; chestBox.castShadow = true;
  const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.48, 12, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xcc6e33, roughness: 0.45 }));
  chestLid.rotation.z = Math.PI * 0.5; chestLid.rotation.x = -Math.PI * 0.5; chestLid.position.y = 0.30;
  const chestLock = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.38), new THREE.MeshStandardMaterial({ color: 0xffe066, metalness: 0.35, roughness: 0.25, emissive: 0xd99b00, emissiveIntensity: 0.35 }));
  chestLock.position.y = 0.24;
  chestGroup.add(chestBox, chestLid, chestLock);
  markRole(chestGroup, 'chest');
  stageRoot.add(chestGroup);

  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), new THREE.MeshStandardMaterial({ map: makeBallTexture(THREE), roughness: 0.32 }));
  ballMesh.castShadow = true; ballMesh.position.set(1.08, 0.24, 0.92);
  markRole(ballMesh, 'ball');
  stageRoot.add(ballMesh);
  const ballPhys = { vy: 0, spin: 0, baseX: 1.08, baseZ: 0.92 };

  const bathProps = new THREE.Group();
  const showerHead = new THREE.Group(); showerHead.position.set(0, 2.38, -0.15);
  const sPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 10), new THREE.MeshStandardMaterial({ color: 0xd2dced, metalness: 0.5, roughness: 0.25 })); sPipe.position.y = 0.35;
  const sBell = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 16), new THREE.MeshStandardMaterial({ color: 0x8cc9ff, metalness: 0.35, roughness: 0.28 })); sBell.position.y = 0.02;
  showerHead.add(sPipe, sBell); markRole(showerHead, 'shower');
  const spongeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.26), new THREE.MeshStandardMaterial({ color: 0xffe04d, roughness: 0.72 }));
  spongeMesh.position.set(-1.26, 0.12, 0.68); spongeMesh.rotation.y = 0.35; spongeMesh.castShadow = true;
  markRole(spongeMesh, 'sponge');
  bathProps.add(showerHead, spongeMesh);
  stageRoot.add(bathProps);

  const lampGroup = new THREE.Group(); lampGroup.position.set(1.36, 0.0, -0.25);
  const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 1.55, 12), new THREE.MeshStandardMaterial({ color: 0xd4a455, metalness: 0.3, roughness: 0.4 })); lampStand.position.y = 0.78;
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0a8, emissive: 0xffd24d, emissiveIntensity: 0.9, roughness: 0.2 });
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.34, 16), lampBulbMat); lampShade.position.y = 1.60;
  lampGroup.add(lampStand, lampShade); markRole(lampGroup, 'lamp');
  stageRoot.add(lampGroup);

  const decorGroup = new THREE.Group(); stageRoot.add(decorGroup);
  const compGroup = new THREE.Group(); stageRoot.add(compGroup);

  // 6. 3D Spadająca Gwiazda (klikalna w play -> +3 💎)
  const starGroup = new THREE.Group();
  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xffe659, emissive: 0xffb800, emissiveIntensity: 0.85, roughness: 0.2 }));
  const starTail = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xfff099, transparent: true, opacity: 0.6 }));
  starTail.rotation.z = Math.PI * 0.5; starTail.position.x = -0.45;
  starGroup.add(starCore, starTail); starGroup.visible = false;
  markRole(starGroup, 'star');
  scene.add(starGroup);

  let starActive = false; let nextStarIn = 7; let rainbowTimer = 0;
  let lastBgKey = ''; let lastDecorKey = ''; let lastCompId = '';

  const syncState = (pet, room = 'play') => {
    if (!pet) return;
    const isSleep = Boolean(pet.isSleeping);
    const dayKey = pet.dayTimeTheme || 'sunset';
    const bgPresetKey = room === 'play' ? `play_${dayKey}` : (room === 'sleep' ? (isSleep ? 'sleep_asleep' : 'sleep_awake') : room);
    if (bgPresetKey !== lastBgKey) {
      lastBgKey = bgPresetKey;
      makeBackdropTexture(bgCanvas, BG_PRESETS[bgPresetKey] || BG_PRESETS.play_sunset, bgPresetKey !== 'sleep_asleep');
      bgTex.needsUpdate = true;
    }

    const ringHex = ROOM_RING_COLORS[pet.roomTheme] || ROOM_RING_COLORS.lavender;
    neonRingMat.color.setHex(ringHex); neonRingMat.emissive.setHex(ringHex);
    podiumTopMat.color.setHex(room === 'play' ? (dayKey === 'night' ? 0x2c785a : 0x57c768) : (room === 'kitchen' ? 0xc48b58 : (room === 'bath' ? 0x7fd8f5 : 0x676cb8)));

    islandProps.visible = room === 'play';
    const hLvl = Math.round(clamp(pet.houseLevel, 1, 4, 1));
    houseWall.scale.y = 0.85 + hLvl * 0.22; houseWall.position.y = 0.42 * houseWall.scale.y;
    houseRoof.position.y = 0.85 * houseWall.scale.y + 0.34;
    houseRoofMat.color.setHex(hLvl >= 4 ? 0xf5c74d : (hLvl === 3 ? 0x7559c7 : (hLvl === 2 ? 0x4f7ad4 : 0xd96159)));
    crownMat.color.setHex(dayKey === 'night' ? 0x4f92ad : 0xff9ec4);

    garden.root.visible = room === 'play';
    garden.sync(pet.gardenPlant);
    ballMesh.visible = room === 'play';
    bathProps.visible = room === 'bath';
    lampGroup.visible = room === 'sleep';
    lampBulbMat.emissiveIntensity = isSleep ? 0.08 : 0.9;
    lampBulbMat.color.setHex(isSleep ? 0x5a6285 : 0xfff0a8);

    chestGroup.visible = room !== 'sleep' && Boolean(pet.daily?.mysteryBoxReady) && !pet.daily?.mysteryBoxOpened;

    const hasGardenRainbow = Array.isArray(pet.equipped?.garden) && pet.equipped.garden.includes('garden_rainbow');
    rainbowGroup.visible = (room === 'play' && hasGardenRainbow) || rainbowTimer > 0;

    // 3D Mebelki dla danego pokoju
    const placed = (pet.roomDecors?.placed || []).filter((d) => d.room === room);
    const dKey = `${room}:${placed.map((d) => d.id).join(',')}`;
    if (dKey !== lastDecorKey) {
      lastDecorKey = dKey;
      disposeObject3D(decorGroup); decorGroup.clear();
      placed.slice(0, 4).forEach((d, idx) => {
        const mesh = buildDecorMesh(THREE, d.id);
        const angle = -2.35 + idx * 0.58;
        mesh.position.set(Math.cos(angle) * 1.38, 0, Math.sin(angle) * 1.38);
        mesh.lookAt(0, 0.2, 0);
        decorGroup.add(mesh);
      });
    }

    // 3D Towarzysz
    const compId = room === 'play' ? (pet.equipped?.companion || '') : '';
    if (compId !== lastCompId) {
      lastCompId = compId;
      disposeObject3D(compGroup); compGroup.clear();
      if (compId) {
        const cMesh = buildCompanionMesh(THREE, compId);
        compGroup.add(cMesh);
      }
    }
  };

  const update = (dt, t, room = 'play') => {
    if (rainbowTimer > 0) rainbowTimer = Math.max(0, rainbowTimer - dt);

    floaters.forEach((f) => {
      f.mesh.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * 0.28;
      f.mesh.rotation.y += dt * 0.7; f.mesh.rotation.x += dt * 0.4;
    });

    if (garden.root.visible) {
      garden.plantDyn.rotation.z = Math.sin(t * 2.1) * 0.06;
      if (garden.waterBadge.visible) {
        garden.waterBadge.position.y = 0.68 + Math.sin(t * 4.2) * 0.06;
        garden.waterBadge.rotation.y += dt * 2.4;
      }
    }

    if (chestGroup.visible) {
      chestGroup.position.y = Math.abs(Math.sin(t * 4.2)) * 0.14;
      chestGroup.rotation.z = Math.sin(t * 5.2) * 0.08;
    }

    if (ballMesh.visible) {
      ballPhys.vy -= 9.5 * dt;
      ballMesh.position.y += ballPhys.vy * dt;
      if (ballMesh.position.y < 0.24) {
        ballMesh.position.y = 0.24;
        ballPhys.vy = Math.abs(ballPhys.vy) > 0.6 ? -ballPhys.vy * 0.52 : 0;
      }
      ballMesh.rotation.x += ballPhys.spin * dt;
      ballPhys.spin *= Math.exp(-2.8 * dt);
    }

    if (compGroup.children.length > 0) {
      const c = compGroup.children[0];
      if (lastCompId === 'comp_butterfly') {
        c.position.set(Math.cos(t * 1.9) * 1.45, 1.35 + Math.sin(t * 3.1) * 0.22, Math.sin(t * 1.9) * 1.15);
        c.rotation.y = -t * 1.9;
        if (c.userData.wings) {
          c.userData.wings[0].rotation.y = Math.sin(t * 14) * 0.65;
          c.userData.wings[1].rotation.y = -Math.sin(t * 14) * 0.65;
        }
      } else {
        const flyY = lastCompId === 'comp_puppy' ? 0.20 + Math.abs(Math.sin(t * 3.8)) * 0.16 : 1.15 + Math.sin(t * 2.4) * 0.16;
        c.position.set(-1.35, flyY, -0.35);
        c.rotation.y = 0.55 + Math.sin(t * 1.4) * 0.18;
      }
    }

    if (room === 'play') {
      if (starActive) {
        starGroup.position.x += 2.35 * dt;
        starGroup.position.y -= 0.35 * dt;
        starCore.rotation.z += dt * 4.5;
        if (starGroup.position.x > 4.6) { starActive = false; starGroup.visible = false; }
      } else {
        nextStarIn -= dt;
        if (nextStarIn <= 0) {
          nextStarIn = 15 + Math.random() * 7;
          starActive = true; starGroup.visible = true;
          starGroup.position.set(-4.4, 2.15 + Math.random() * 0.55, -1.2);
        }
      }
    } else if (starActive) {
      starActive = false; starGroup.visible = false;
    }
  };

  return {
    stageRoot,
    syncState,
    update,
    kickBall() { ballPhys.vy = 4.6; ballPhys.spin = 8.5; },
    showBathRainbow() { rainbowTimer = 6.5; },
    catchShootingStar() {
      if (!starActive) return null;
      const pos = starGroup.position.clone();
      starActive = false; starGroup.visible = false;
      return pos;
    },
    getGardenWorldPos() { return garden.root.position.clone().add(new THREE.Vector3(0, 0.55, 0)); },
    getChestWorldPos() { return chestGroup.position.clone().add(new THREE.Vector3(0, 0.4, 0)); }
  };
}
