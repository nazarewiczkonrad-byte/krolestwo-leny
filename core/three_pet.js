/**
 * Królestwo Leny v8.1 — 3D Bohater w stylu Brawl Stars („Kit / Chibi Brawler”)
 * Overhaul Krok B | Cel-Shading (zero szarych cieni), malowane futerko, pas z gwiazdą, wielkie uszy, kolorowe oczy
 */

import { clamp } from './storage.js';
import { addToonOutline, disposeObject3D, getToonGradientMap } from './three_engine.js';

const FUR_STYLES = Object.freeze({
  cream:    { main: '#fff2d8', stripe: '#e8c48e', belly: '#fffbf2', dark: '#d6a96e', ear: '#ff9cb5', iris: 0x2ec7ff, scarf: 0xff476f },
  ginger:   { main: '#ffaa52', stripe: '#d96e26', belly: '#ffe3bd', dark: '#c75d1c', ear: '#ffad9e', iris: 0x45e88a, scarf: 0x3b82ff },
  lavender: { main: '#d9bfff', stripe: '#9f78e6', belly: '#f4ebff', dark: '#8c66d4', ear: '#ff9ed0', iris: 0xffc83d, scarf: 0xff529b },
  sky:      { main: '#8ed6ff', stripe: '#4b9be6', belly: '#dff5ff', dark: '#3d82cc', ear: '#ffadc9', iris: 0xffb833, scarf: 0xff5964 },
  mint:     { main: '#86ebc6', stripe: '#3eb88c', belly: '#d9fff0', dark: '#319c75', ear: '#ffa8c4', iris: 0x9e6bff, scarf: 0xff7043 },
  gold:     { main: '#ffd954', stripe: '#e09a19', belly: '#fff6cc', dark: '#c78010', ear: '#ffa6c2', iris: 0x38d6ff, scarf: 0xd9386b }
});

const DIRT_COORDS = Object.freeze([
  [-0.22, 0.48, 0.38], [0.24, 0.38, 0.36], [-0.26, 1.08, 0.45], [0.24, 1.04, 0.44]
]);

const POOP_SLOTS = Object.freeze([
  [-1.08, 0.0, 0.56], [1.10, 0.0, 0.58], [-1.26, 0.0, -0.18]
]);

function markPetRole(obj, role = 'pet') {
  obj.traverse((ch) => { if (!ch.userData?.isOutline) ch.userData.hitRole = role; });
}

function makeFurTexture(THREE, pal, isHead = false) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, pal.main); g.addColorStop(0.75, pal.main); g.addColorStop(1, pal.stripe);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = pal.stripe;
  if (isHead) {
    // Urocze prążki na czole i boczkach głowy (styl Brawl Stars Kit!)
    [[128, 42, 11, 24], [108, 48, 8, 19], [148, 48, 8, 19]].forEach(([x, y, rx, ry]) => {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    });
    // Subtelne boczne paski policzkowe
    ctx.globalAlpha = 0.72;
    [[54, 126, 20, 7], [58, 144, 16, 6], [202, 126, 20, 7], [198, 144, 16, 6]].forEach(([x, y, rx, ry]) => {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  } else {
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath(); ctx.ellipse(42, 92 + i * 28, 22, 7, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(214, 92 + i * 28, 22, 7, -0.15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarEmblem(THREE, color = 0xffe047) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 0.11 : 0.052;
    const a = (Math.PI * i) / 5 + Math.PI / 2;
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
  geo.center();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: 0xc98a00, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.25 }));
}

function buildSpeciesParts(THREE, species, mats, toonMap) {
  const earsGroup = new THREE.Group();
  const tailGroup = new THREE.Group();

  if (species === 'bunny') {
    [-0.31, 0.31].forEach((x, idx) => {
      const holder = new THREE.Group(); holder.position.set(x, 0.38, -0.02);
      holder.rotation.z = x < 0 ? 0.24 : -0.34;
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.44, 8, 12), mats.solid);
      ear.position.y = 0.26; ear.castShadow = true; ear.add(addToonOutline(THREE, ear.geometry, 1.07));
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 6, 8), mats.ear);
      inner.position.set(0, 0.25, 0.065);
      holder.add(ear, inner);
      if (idx === 1) holder.rotation.x = 0.18;
      earsGroup.add(holder);
    });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mats.belly);
    puff.position.set(0, 0.06, -0.14); puff.add(addToonOutline(THREE, puff.geometry, 1.07));
    tailGroup.add(puff);
  } else if (species === 'dragon') {
    const hornMat = new THREE.MeshToonMaterial({ color: 0xffd54f, gradientMap: toonMap });
    [-0.32, 0.32].forEach((x) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.42, 12), hornMat);
      horn.position.set(x, 0.44, -0.03); horn.rotation.z = x < 0 ? 0.38 : -0.38; horn.castShadow = true;
      horn.add(addToonOutline(THREE, horn.geometry, 1.08));
      earsGroup.add(horn);
    });
    for (let i = 0; i < 3; i += 1) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.12 - i * 0.025, 10, 8), mats.dark);
      seg.position.set(0, 0.05 + i * 0.08, -0.14 - i * 0.16); seg.add(addToonOutline(THREE, seg.geometry, 1.08));
      tailGroup.add(seg);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.20, 6), hornMat);
    tip.position.set(0, 0.25, -0.60); tip.rotation.x = -Math.PI * 0.45; tailGroup.add(tip);
  } else {
    const isFox = species === 'fox';
    const h = isFox ? 0.48 : 0.38;
    const rad = isFox ? 0.18 : 0.175;
    [-0.36, 0.36].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 14), mats.solid);
      ear.position.set(x, 0.38 + (isFox ? 0.05 : 0), -0.02);
      ear.rotation.z = x < 0 ? 0.42 : -0.42; ear.castShadow = true;
      ear.add(addToonOutline(THREE, ear.geometry, 1.07));
      const inner = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.58, h * 0.65, 10), mats.ear);
      inner.position.set(0, -0.02, 0.065); ear.add(inner);
      if (isFox) {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.45, h * 0.32, 10), mats.dark);
        tip.position.y = h * 0.34; ear.add(tip);
      }
      earsGroup.add(ear);
    });
    // Wesoły uniesiony ogonek (puszysty u lisa, sprężysty z końcówką u kota)
    for (let i = 0; i < 3; i += 1) {
      const r = isFox ? (0.14 + (i === 1 ? 0.05 : 0)) : 0.088;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i === 2 ? mats.belly : mats.dark);
      seg.position.set(0, 0.08 + i * 0.14, -0.14 - i * 0.15);
      seg.add(addToonOutline(THREE, seg.geometry, 1.08));
      tailGroup.add(seg);
    }
  }
  return { earsGroup, tailGroup };
}

function buildPoopMesh(THREE, toonMap) {
  const g = new THREE.Group();
  const pMat = new THREE.MeshToonMaterial({ color: 0x85512c, gradientMap: toonMap });
  const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.06, 10, 18), pMat); t1.rotation.x = Math.PI * 0.5; t1.position.y = 0.06; t1.castShadow = true;
  const t2 = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.05, 10, 16), pMat); t2.rotation.x = Math.PI * 0.5; t2.position.y = 0.14;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 12), pMat); tip.position.y = 0.23;
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeB = new THREE.MeshBasicMaterial({ color: 0x181c2b });
  [-0.042, 0.042].forEach((ex) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeW); e.position.set(ex, 0.14, 0.11);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeB); p.position.set(ex, 0.14, 0.13);
    g.add(e, p);
  });
  const flies = [];
  const flyMat = new THREE.MeshBasicMaterial({ color: 0x1c2233 });
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 3; i += 1) {
    const fg = new THREE.Group();
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), flyMat);
    const fw = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 4), wingMat); fw.scale.set(1.6, 0.3, 0.7); fw.position.y = 0.02;
    fg.add(fb, fw); g.add(fg); flies.push(fg);
  }
  g.add(t1, t2, tip); g.userData.flies = flies; markPetRole(g, 'poop'); return g;
}

export function createThreePet(viewport) {
  const { THREE, turntableGroup } = viewport;
  const toonMap = getToonGradientMap(THREE);

  const petRoot = new THREE.Group();
  turntableGroup.add(petRoot);

  const motionGroup = new THREE.Group();
  petRoot.add(motionGroup);

  const defPal = FUR_STYLES.cream;
  const mats = {
    bodyFur: new THREE.MeshToonMaterial({ map: makeFurTexture(THREE, defPal, false), gradientMap: toonMap }),
    headFur: new THREE.MeshToonMaterial({ map: makeFurTexture(THREE, defPal, true), gradientMap: toonMap }),
    solid:   new THREE.MeshToonMaterial({ color: defPal.main, gradientMap: toonMap }),
    belly:   new THREE.MeshToonMaterial({ color: defPal.belly, gradientMap: toonMap }),
    dark:    new THREE.MeshToonMaterial({ color: defPal.dark, gradientMap: toonMap }),
    ear:     new THREE.MeshToonMaterial({ color: defPal.ear, gradientMap: toonMap }),
    scarf:   new THREE.MeshToonMaterial({ color: defPal.scarf, gradientMap: toonMap }),
    belt:    new THREE.MeshToonMaterial({ color: 0x263580, gradientMap: toonMap }),
    gold:    new THREE.MeshStandardMaterial({ color: 0xffd84d, emissive: 0xb87b00, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.35 }),
    cheek:   new THREE.MeshBasicMaterial({ color: 0xff7da8, transparent: true, opacity: 0.62 }),
    eyeW:    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    iris:    new THREE.MeshBasicMaterial({ color: defPal.iris }),
    pupil:   new THREE.MeshBasicMaterial({ color: 0x161229 }),
    nose:    new THREE.MeshToonMaterial({ color: 0xff628f, gradientMap: toonMap }),
    mouth:   new THREE.MeshBasicMaterial({ color: 0x7a1c3c }),
    dirt:    new THREE.MeshToonMaterial({ color: 0x785032, gradientMap: toonMap })
  };

  // --- Ciałko Brawlera + Pas Bohatera z Gwiazdką + Apaszka ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.56;
  motionGroup.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 22), mats.bodyFur);
  torso.scale.set(0.96, 1.06, 0.88); torso.castShadow = true; torso.receiveShadow = true;
  torso.add(addToonOutline(THREE, torso.geometry, 1.05));
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), mats.belly);
  belly.scale.set(0.88, 0.96, 0.48); belly.position.set(0, -0.02, 0.25);
  bodyGroup.add(torso, belly);

  // Pas Bohatera z wielką złotą klamrą i gwiazdką (Brawl Stars look!)
  const beltGroup = new THREE.Group(); beltGroup.position.y = -0.14;
  const beltBand = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.068, 10, 28), mats.belt);
  beltBand.rotation.x = Math.PI * 0.5; beltBand.scale.set(1.02, 0.92, 1);
  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.05, 18), mats.gold);
  buckle.rotation.x = Math.PI * 0.5; buckle.position.set(0, 0, 0.37);
  buckle.add(addToonOutline(THREE, buckle.geometry, 1.09));
  const starEmblem = createStarEmblem(THREE, 0xffe454);
  starEmblem.position.set(0, 0, 0.405);
  beltGroup.add(beltBand, buckle, starEmblem);
  bodyGroup.add(beltGroup);

  // Czerwona/kolorowa apaszka bohatera na szyi
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.065, 10, 24), mats.scarf);
  scarfRing.rotation.x = Math.PI * 0.5; scarfRing.position.y = 0.38;
  scarfRing.add(addToonOutline(THREE, scarfRing.geometry, 1.06));
  const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.36, 8), mats.scarf);
  scarfTail.position.set(-0.18, 0.28, -0.34); scarfTail.rotation.set(0.65, 0, 0.35);
  bodyGroup.add(scarfRing, scarfTail);

  // Pewne stópki z białymi skarpetkami (lekki bohaterski rozkrok)
  [-0.22, 0.22].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), mats.belly);
    foot.scale.set(0.95, 0.65, 1.38); foot.position.set(fx, -0.45, 0.10);
    foot.rotation.y = fx < 0 ? 0.18 : -0.18; foot.castShadow = true;
    foot.add(addToonOutline(THREE, foot.geometry, 1.07));
    bodyGroup.add(foot);
  });

  // Dynamiczne łapki Brawlera (lewa przy boku, prawa wesoło uniesiona do góry!)
  const pawL = new THREE.Group(); pawL.position.set(-0.44, 0.10, 0.08);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.22, 8, 12), mats.solid);
  armL.position.set(-0.04, -0.10, 0.04); armL.rotation.z = 0.52; armL.castShadow = true;
  armL.add(addToonOutline(THREE, armL.geometry, 1.08));
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), mats.belly);
  handL.position.set(-0.11, -0.22, 0.08); pawL.add(armL, handL);

  const pawR = new THREE.Group(); pawR.position.set(0.42, 0.16, 0.08);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 8, 12), mats.solid);
  armR.position.set(0.08, 0.12, 0.06); armR.rotation.z = -0.68; armR.rotation.x = -0.18; armR.castShadow = true;
  armR.add(addToonOutline(THREE, armR.geometry, 1.08));
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), mats.belly);
  handR.position.set(0.19, 0.24, 0.11); pawR.add(armR, handR);
  motionGroup.add(pawL, pawR);

  // --- Główka Brawlera + Kolorowe Oczy + Brwi + Wąsiki ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.30;
  motionGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.50, 28, 24), mats.headFur);
  skull.scale.set(1.08, 0.94, 0.98); skull.castShadow = true; skull.receiveShadow = true;
  skull.add(addToonOutline(THREE, skull.geometry, 1.045));
  headGroup.add(skull);

  // Ekspresyjne oczy Brawl Stars z kolorową tęczówką, podwójnym blikiem i brwiami
  const eyes = [];
  [-0.195, 0.195].forEach((ex) => {
    const eg = new THREE.Group(); eg.position.set(ex, 0.03, 0.415);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 14), mats.eyeW);
    white.scale.set(0.95, 1.10, 0.62);
    const pupilGroup = new THREE.Group(); pupilGroup.position.z = 0.052;
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), mats.iris); iris.scale.set(0.96, 1.06, 0.52);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), mats.pupil); pupil.scale.set(0.96, 1.06, 0.52); pupil.position.z = 0.022;
    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 8), mats.eyeW); glint1.position.set(-0.028, 0.036, 0.052);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), mats.eyeW); glint2.position.set(0.026, -0.024, 0.052);
    pupilGroup.add(iris, pupil, glint1, glint2);

    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.solid);
    lid.scale.set(1.0, 1.10, 0.70); lid.rotation.x = -1.28;

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.10, 4, 8), mats.dark);
    brow.rotation.z = Math.PI * 0.5 + (ex < 0 ? 0.18 : -0.18);
    brow.position.set(0, 0.17, 0.03);

    eg.add(white, pupilGroup, lid, brow);
    headGroup.add(eg);
    eyes.push({ group: eg, pupilGroup, lid, brow });
  });

  // Policzki, kocie wąsiki 3D, słodki nosek i buźka
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0x3b2c4a });
  [-1, 1].forEach((s) => {
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), mats.cheek);
    ch.scale.set(1.22, 0.72, 0.42); ch.position.set(s * 0.32, -0.09, 0.42);
    headGroup.add(ch);
    [-0.04, -0.10].forEach((wy, wi) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.19, 6), whiskerMat);
      w.rotation.z = Math.PI * 0.5 + s * (wi === 0 ? 0.12 : -0.12);
      w.position.set(s * 0.46, wy, 0.34); headGroup.add(w);
    });
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mats.nose);
  nose.scale.set(1.25, 0.85, 0.78); nose.position.set(0, -0.055, 0.495);
  headGroup.add(nose);

  const smileGroup = new THREE.Group(); smileGroup.position.set(0, -0.14, 0.475);
  const smileMat = new THREE.MeshBasicMaterial({ color: 0x382038 });
  [-0.045, 0.045].forEach((sx) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.013, 8, 12, Math.PI), smileMat);
    arc.rotation.z = Math.PI; arc.position.x = sx; smileGroup.add(arc);
  });
  const openMouth = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), mats.mouth);
  openMouth.scale.set(1.1, 1.15, 0.5); openMouth.position.set(0, -0.15, 0.47); openMouth.visible = false;
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mats.ear);
  tongue.scale.set(1.0, 0.55, 0.6); tongue.position.set(0, -0.05, 0.05); openMouth.add(tongue);
  headGroup.add(smileGroup, openMouth);

  const speciesEarsAnchor = new THREE.Group(); headGroup.add(speciesEarsAnchor);
  const speciesTailAnchor = new THREE.Group(); speciesTailAnchor.position.set(0, -0.12, -0.35); bodyGroup.add(speciesTailAnchor);

  const dirtMeshes = DIRT_COORDS.map(([x, y, z], idx) => {
    const dm = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.dirt);
    dm.scale.set(1.25, 0.85, 0.4); dm.position.set(x, y, z); dm.rotation.z = idx * 0.6;
    dm.visible = false; motionGroup.add(dm); return dm;
  });

  const poopGroup = new THREE.Group(); turntableGroup.add(poopGroup);
  const poopPool = POOP_SLOTS.map(([x, y, z]) => {
    const pm = buildPoopMesh(THREE, toonMap); pm.position.set(x, y, z); pm.visible = false; poopGroup.add(pm); return pm;
  });

  // Gniazda (Sockets) dla 3D Szafy (idealnie nad czołem między uszami i w uniesionej prawej łapce!)
  const sockets = {
    hat: new THREE.Group(), face: new THREE.Group(), back: new THREE.Group(),
    hand: new THREE.Group(), mouth: new THREE.Group(), aura: new THREE.Group()
  };
  sockets.hat.position.set(0, 0.46, 0.02); headGroup.add(sockets.hat);
  sockets.face.position.set(0, 0.03, 0.48); headGroup.add(sockets.face);
  sockets.mouth.position.set(0, -0.14, 0.52); headGroup.add(sockets.mouth);
  sockets.back.position.set(0, 0.14, -0.36); bodyGroup.add(sockets.back);
  sockets.hand.position.set(0.22, 0.28, 0.13); pawR.add(sockets.hand);
  sockets.aura.position.set(0, 0.04, 0); petRoot.add(sockets.aura);

  let currentSpecies = ''; let currentFur = '';
  let fatFactor = 0.2; let isSleeping = false; let isTired = false;

  const syncState = (pet) => {
    if (!pet) return;
    const furKey = FUR_STYLES[pet.furColor] ? pet.furColor : 'cream';
    if (furKey !== currentFur) {
      currentFur = furKey;
      const p = FUR_STYLES[furKey];
      mats.bodyFur.map?.dispose(); mats.bodyFur.map = makeFurTexture(THREE, p, false); mats.bodyFur.needsUpdate = true;
      mats.headFur.map?.dispose(); mats.headFur.map = makeFurTexture(THREE, p, true); mats.headFur.needsUpdate = true;
      mats.solid.color.set(p.main); mats.belly.color.set(p.belly); mats.dark.color.set(p.dark);
      mats.ear.color.set(p.ear); mats.scarf.color.set(p.scarf); mats.iris.color.setHex(p.iris);
    }

    const sp = ['cat', 'bunny', 'fox', 'dragon'].includes(pet.species) ? pet.species : 'cat';
    if (sp !== currentSpecies) {
      currentSpecies = sp;
      disposeObject3D(speciesEarsAnchor); speciesEarsAnchor.clear();
      disposeObject3D(speciesTailAnchor); speciesTailAnchor.clear();
      const parts = buildSpeciesParts(THREE, sp, mats, toonMap);
      speciesEarsAnchor.add(parts.earsGroup); speciesTailAnchor.add(parts.tailGroup);
      markPetRole(petRoot, 'pet');
    }

    const chubR = clamp(pet.chubbiness ?? 28, 0, 100, 28) / 100;
    const kgR = clamp(((pet.weightKg ?? 4) - 4) / 8, 0, 1, 0);
    fatFactor = Math.max(chubR, kgR);
    isSleeping = Boolean(pet.isSleeping);
    isTired = !isSleeping && (pet.energy ?? 90) < 42;

    const dirt = Math.round(clamp(pet.dirtSpots || 0, 0, 4, 0));
    dirtMeshes.forEach((m, i) => { m.visible = i < dirt; });
    const poops = Math.round(clamp(pet.poopCount || 0, 0, 3, 0));
    poopPool.forEach((p, i) => { p.visible = i < poops; });
  };

  const update = (dt, t, fx = {}) => {
    const breathe = Math.sin(t * (isSleeping ? 1.7 : 3.0));
    // Urocze, kontrolowane zaokrąglenie Pączusia (max +18% -> nigdy nie zjada uszu ani łapek!)
    const bodyWidth = 1 + fatFactor * 0.18;
    bodyGroup.scale.set(bodyWidth * (fx.squashX || 1), (1 + fatFactor * 0.05 + breathe * 0.024) * (fx.squashY || 1), 1 + fatFactor * 0.15);
    headGroup.scale.set(1 + fatFactor * 0.04, 1 + fatFactor * 0.02, 1 + fatFactor * 0.03);
    headGroup.position.y = 1.29 + breathe * 0.026;
    headGroup.rotation.y = -0.10 + (fx.shakeNo || 0) + (fx.headYaw || 0);
    headGroup.rotation.z = Math.sin(t * 1.5) * 0.035 + (fx.headRoll || 0);

    // Bohaterski skręt 3/4 (+0.14 rad) w spoczynku!
    motionGroup.position.set(fx.dx || 0, fx.dy || 0, fx.dz || 0);
    motionGroup.rotation.set(fx.rotX || 0, 0.14 + (fx.rotY || 0), (fx.rotZ || 0) + (fatFactor > 0.65 && !isSleeping ? Math.sin(t * 3.0) * 0.035 : 0));

    // Łapki odsuwają się wraz z brzuszkiem i żywo gestykulują!
    pawL.position.set(-0.42 * bodyWidth, 0.66 + breathe * 0.02, 0.08);
    pawR.position.set(0.41 * bodyWidth, 0.72 + breathe * 0.025, 0.10);
    const waveR = isSleeping ? -0.55 : (fx.excited ? Math.sin(t * 15) * 0.35 : Math.sin(t * 2.8) * 0.10);
    pawR.rotation.z = waveR;
    pawL.rotation.z = fx.excited ? -Math.sin(t * 15) * 0.32 : Math.sin(t * 2.4) * 0.06;
    speciesTailAnchor.rotation.y = Math.sin(t * (isSleeping ? 1.2 : 4.4)) * 0.36;

    const autoBlink = (t % 4.3) > 4.16;
    const lookX = clamp(fx.lookX || 0, -0.04, 0.04, 0);
    const lookY = clamp(fx.lookY || 0, -0.03, 0.03, 0);
    eyes.forEach((eye, idx) => {
      eye.pupilGroup.position.set(isSleeping ? 0 : lookX, isSleeping ? 0 : lookY, 0.052);
      const closed = isSleeping || autoBlink || Boolean(fx.happySquint) || (Boolean(fx.winkRight) && idx === 1);
      const targetLid = closed ? 0.12 : (isTired ? -0.68 : -1.28);
      eye.lid.rotation.x += (targetLid - eye.lid.rotation.x) * Math.min(1, dt * 18);
    });

    const chewing = (fx.chewTimer || 0) > 0;
    const showOpen = Boolean(fx.mouthOpen) || chewing;
    smileGroup.visible = !showOpen; openMouth.visible = showOpen;
    if (chewing) { const m = 0.65 + Math.abs(Math.sin(t * 24)) * 0.55; openMouth.scale.set(1.05 * m, 1.15 * m, 0.5); }
    else if (showOpen) openMouth.scale.set(1.15, 1.22, 0.5);

    poopPool.forEach((pm, pIdx) => {
      if (!pm.visible) return;
      pm.userData.flies.forEach((fly, fIdx) => {
        const a = t * (4.0 + fIdx * 1.1) + pIdx * 1.7 + fIdx * 2.1;
        fly.position.set(Math.cos(a) * (0.18 + fIdx * 0.04), 0.34 + Math.sin(a * 1.6) * 0.08 + fIdx * 0.04, Math.sin(a) * (0.18 + fIdx * 0.04));
      });
    });
  };

  markPetRole(petRoot, 'pet');
  return {
    petRoot, motionGroup, bodyGroup, headGroup, sockets, syncState, update,
    getMouthWorldPos() { const v = new THREE.Vector3(); sockets.mouth.getWorldPosition(v); return v; }
  };
}
