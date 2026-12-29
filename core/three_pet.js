/**
 * Królestwo Leny — Proceduralny Model 3D Towarzysza w stylu Brawl Stars (v8.0)
 * Krok 3 | 4 gatunki (cat/bunny/fox/dragon), 6 kolorów futra, Toon Outline, oczy 3D, Pączuś, brud i kupka 3D
 */

import { clamp } from './storage.js';
import { addToonOutline, disposeObject3D } from './three_engine.js';

const FUR_HEX = Object.freeze({
  cream:    { main: 0xfff0d4, belly: 0xfffaf0, dark: 0xd4b082, ear: 0xf7a8bb },
  ginger:   { main: 0xf5a258, belly: 0xffd8ab, dark: 0xba6628, ear: 0xf7b3a4 },
  lavender: { main: 0xd8c0ff, belly: 0xf2e8ff, dark: 0x9476c7, ear: 0xf7a8cf },
  sky:      { main: 0xa3daff, belly: 0xdcf3ff, dark: 0x5c97c7, ear: 0xffb5d0 },
  mint:     { main: 0x9ae8cc, belly: 0xd6faec, dark: 0x4fa689, ear: 0xfab3c8 },
  gold:     { main: 0xffd86b, belly: 0xfff3c2, dark: 0xc98a22, ear: 0xffadc2 }
});

const DIRT_COORDS = Object.freeze([
  [-0.24, 0.45, 0.44], [0.28, 0.36, 0.40], [-0.26, 0.96, 0.46], [0.25, 0.92, 0.45]
]);

const POOP_SLOTS = Object.freeze([
  [-1.02, 0.0, 0.56], [1.04, 0.0, 0.58], [-1.22, 0.0, -0.18]
]);

function markPetRole(obj, role = 'pet') {
  obj.traverse((ch) => { if (!ch.userData?.isOutline) ch.userData.hitRole = role; });
}

function buildSpeciesParts(THREE, species, mats) {
  const earsGroup = new THREE.Group();
  const tailGroup = new THREE.Group();

  if (species === 'bunny') {
    [-0.22, 0.22].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 8, 12), mats.main);
      ear.position.set(x, 0.56, -0.02); ear.rotation.z = x < 0 ? 0.16 : -0.16; ear.castShadow = true;
      ear.add(addToonOutline(THREE, ear.geometry, 1.07));
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 8), mats.ear);
      inner.position.set(0, -0.01, 0.06); ear.add(inner);
      earsGroup.add(ear);
    });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mats.belly);
    puff.position.set(0, 0.05, -0.14); puff.add(addToonOutline(THREE, puff.geometry, 1.07));
    tailGroup.add(puff);
  } else if (species === 'dragon') {
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xffd55e, roughness: 0.35, metalness: 0.15 });
    [-0.22, 0.22].forEach((x) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 12), hornMat);
      horn.position.set(x, 0.48, -0.04); horn.rotation.z = x < 0 ? 0.30 : -0.30; horn.castShadow = true;
      horn.add(addToonOutline(THREE, horn.geometry, 1.08));
      earsGroup.add(horn);
    });
    for (let i = 0; i < 3; i += 1) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.13 - i * 0.028, 10, 8), mats.dark);
      seg.position.set(0, 0.04 + i * 0.06, -0.14 - i * 0.17);
      tailGroup.add(seg);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 6), hornMat);
    tip.position.set(0, 0.22, -0.62); tip.rotation.x = -Math.PI * 0.45;
    tailGroup.add(tip);
  } else {
    const isFox = species === 'fox';
    const h = isFox ? 0.42 : 0.32;
    [-0.26, 0.26].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, h, 14), mats.main);
      ear.position.set(x, 0.44 + (isFox ? 0.05 : 0), -0.02); ear.rotation.z = x < 0 ? 0.28 : -0.28; ear.castShadow = true;
      ear.add(addToonOutline(THREE, ear.geometry, 1.07));
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, h * 0.65, 10), mats.ear);
      inner.position.set(0, -0.02, 0.06); ear.add(inner);
      earsGroup.add(ear);
    });
    for (let i = 0; i < 3; i += 1) {
      const r = isFox ? (0.14 + (i === 1 ? 0.05 : 0)) : 0.085;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), (isFox && i === 2) ? mats.belly : mats.dark);
      seg.position.set(0, 0.06 + i * 0.12, -0.14 - i * 0.16);
      seg.add(addToonOutline(THREE, seg.geometry, 1.08));
      tailGroup.add(seg);
    }
  }
  return { earsGroup, tailGroup };
}

function buildPoopMesh(THREE) {
  const g = new THREE.Group();
  const pMat = new THREE.MeshStandardMaterial({ color: 0x7a4b29, roughness: 0.58 });
  const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.065, 10, 18), pMat); t1.rotation.x = Math.PI * 0.5; t1.position.y = 0.06; t1.castShadow = true;
  const t2 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.055, 10, 16), pMat); t2.rotation.x = Math.PI * 0.5; t2.position.y = 0.15;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 12), pMat); tip.position.y = 0.24;
  const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const eyeB = new THREE.MeshStandardMaterial({ color: 0x181c2b, roughness: 0.2 });
  [-0.045, 0.045].forEach((ex) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeW); e.position.set(ex, 0.15, 0.12);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeB); p.position.set(ex, 0.15, 0.14);
    g.add(e, p);
  });
  const flies = [];
  const flyMat = new THREE.MeshBasicMaterial({ color: 0x1c2233 });
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 3; i += 1) {
    const fg = new THREE.Group();
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), flyMat);
    const fw = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), wingMat); fw.scale.set(1.6, 0.3, 0.7); fw.position.y = 0.02;
    fg.add(fb, fw); g.add(fg); flies.push(fg);
  }
  g.add(t1, t2, tip);
  g.userData.flies = flies;
  markPetRole(g, 'poop');
  return g;
}

export function createThreePet(viewport) {
  const { THREE, turntableGroup } = viewport;

  const petRoot = new THREE.Group();
  turntableGroup.add(petRoot);

  const motionGroup = new THREE.Group();
  petRoot.add(motionGroup);

  const mats = {
    main:  new THREE.MeshStandardMaterial({ color: FUR_HEX.cream.main, roughness: 0.48, metalness: 0.03 }),
    belly: new THREE.MeshStandardMaterial({ color: FUR_HEX.cream.belly, roughness: 0.52, metalness: 0.02 }),
    dark:  new THREE.MeshStandardMaterial({ color: FUR_HEX.cream.dark, roughness: 0.52, metalness: 0.03 }),
    ear:   new THREE.MeshStandardMaterial({ color: FUR_HEX.cream.ear, roughness: 0.55 }),
    cheek: new THREE.MeshStandardMaterial({ color: 0xff85a8, roughness: 0.55, transparent: true, opacity: 0.65 }),
    eyeW:  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x161224, roughness: 0.08, metalness: 0.1 }),
    nose:  new THREE.MeshStandardMaterial({ color: 0xe66a8c, roughness: 0.35 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x731f3b, roughness: 0.4 }),
    dirt:  new THREE.MeshStandardMaterial({ color: 0x755238, roughness: 0.88 })
  };

  // --- Ciałko + Brzuszek + Łapki ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.56;
  motionGroup.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.50, 26, 22), mats.main);
  torso.scale.set(1.02, 0.96, 0.92); torso.castShadow = true; torso.receiveShadow = true;
  torso.add(addToonOutline(THREE, torso.geometry, 1.045));
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), mats.belly);
  belly.scale.set(0.92, 0.94, 0.52); belly.position.set(0, -0.04, 0.31);
  bodyGroup.add(torso, belly);

  // Dolne stópki
  [-0.24, 0.24].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), mats.main);
    foot.scale.set(1.0, 0.62, 1.32); foot.position.set(fx, -0.45, 0.14); foot.castShadow = true;
    foot.add(addToonOutline(THREE, foot.geometry, 1.07));
    bodyGroup.add(foot);
  });

  // Ruchome przednie łapki
  const pawL = new THREE.Group(); pawL.position.set(-0.46, 0.02, 0.12);
  const pawLM = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 8, 12), mats.main);
  pawLM.rotation.z = 0.45; pawLM.castShadow = true; pawLM.add(addToonOutline(THREE, pawLM.geometry, 1.08));
  pawL.add(pawLM);

  const pawR = new THREE.Group(); pawR.position.set(0.46, 0.02, 0.12);
  const pawRM = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 8, 12), mats.main);
  pawRM.rotation.z = -0.45; pawRM.castShadow = true; pawRM.add(addToonOutline(THREE, pawRM.geometry, 1.08));
  pawR.add(pawRM);
  bodyGroup.add(pawL, pawR);

  // --- Główka + Twarz 3D ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.24;
  motionGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.54, 28, 24), mats.main);
  skull.scale.set(1.08, 0.94, 0.98); skull.castShadow = true; skull.receiveShadow = true;
  skull.add(addToonOutline(THREE, skull.geometry, 1.045));
  headGroup.add(skull);

  // Wielkie błyszczące 3D oczy z powiekami i podwójnym blikiem
  const eyes = [];
  [-0.21, 0.21].forEach((ex) => {
    const eg = new THREE.Group(); eg.position.set(ex, 0.05, 0.44);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), mats.eyeW);
    white.scale.set(0.95, 1.08, 0.65);
    const pupilGroup = new THREE.Group(); pupilGroup.position.z = 0.055;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), mats.pupil);
    pupil.scale.set(0.95, 1.05, 0.55);
    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), mats.eyeW); glint1.position.set(-0.028, 0.032, 0.042);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), mats.eyeW); glint2.position.set(0.025, -0.025, 0.042);
    pupilGroup.add(pupil, glint1, glint2);

    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.main);
    lid.scale.set(1.0, 1.08, 0.72); lid.rotation.x = -1.25;
    eg.add(white, pupilGroup, lid);
    headGroup.add(eg);
    eyes.push({ group: eg, pupilGroup, lid });
  });

  // Policzki, nosek i buźka (uśmiech + otwarta buzia przy karmieniu)
  [-0.33, 0.33].forEach((cx) => {
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.cheek);
    ch.scale.set(1.2, 0.75, 0.45); ch.position.set(cx, -0.08, 0.45);
    headGroup.add(ch);
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), mats.nose);
  nose.scale.set(1.2, 0.85, 0.8); nose.position.set(0, -0.04, 0.53);
  headGroup.add(nose);

  const smileGroup = new THREE.Group(); smileGroup.position.set(0, -0.13, 0.50);
  const smileMat = new THREE.MeshBasicMaterial({ color: 0x472838 });
  [-0.045, 0.045].forEach((sx) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 12, Math.PI), smileMat);
    arc.rotation.z = Math.PI; arc.position.x = sx; smileGroup.add(arc);
  });
  const openMouth = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), mats.mouth);
  openMouth.scale.set(1.1, 1.15, 0.5); openMouth.position.set(0, -0.15, 0.49); openMouth.visible = false;
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), mats.ear);
  tongue.scale.set(1.0, 0.55, 0.6); tongue.position.set(0, -0.05, 0.05); openMouth.add(tongue);
  headGroup.add(smileGroup, openMouth);

  // Kontenery gatunku (uszka + ogonek)
  const speciesEarsAnchor = new THREE.Group(); headGroup.add(speciesEarsAnchor);
  const speciesTailAnchor = new THREE.Group(); speciesTailAnchor.position.set(0, -0.14, -0.40); bodyGroup.add(speciesTailAnchor);

  // Plamki brudu 3D
  const dirtMeshes = DIRT_COORDS.map(([x, y, z], idx) => {
    const dm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mats.dirt);
    dm.scale.set(1.25, 0.85, 0.4); dm.position.set(x, y, z); dm.rotation.z = idx * 0.6;
    dm.visible = false; motionGroup.add(dm); return dm;
  });

  // 3D Kupki z muchami na podeście
  const poopGroup = new THREE.Group();
  turntableGroup.add(poopGroup);
  const poopPool = POOP_SLOTS.map(([x, y, z]) => {
    const pm = buildPoopMesh(THREE);
    pm.position.set(x, y, z); pm.visible = false;
    poopGroup.add(pm); return pm;
  });

  // Gniazda (Sockets) dla 3D Szafy (Krok 4) i 3D Animacji (Krok 5)
  const sockets = {
    hat: new THREE.Group(),
    face: new THREE.Group(),
    back: new THREE.Group(),
    hand: new THREE.Group(),
    mouth: new THREE.Group(),
    aura: new THREE.Group()
  };
  sockets.hat.position.set(0, 0.48, 0); headGroup.add(sockets.hat);
  sockets.face.position.set(0, 0.04, 0.50); headGroup.add(sockets.face);
  sockets.mouth.position.set(0, -0.14, 0.56); headGroup.add(sockets.mouth);
  sockets.back.position.set(0, 0.10, -0.42); bodyGroup.add(sockets.back);
  sockets.hand.position.set(0.10, -0.12, 0.10); pawR.add(sockets.hand);
  sockets.aura.position.set(0, 0.04, 0); petRoot.add(sockets.aura);

  let currentSpecies = ''; let currentFur = '';
  let fatFactor = 0.25; let isSleeping = false; let isTired = false;

  const syncState = (pet) => {
    if (!pet) return;
    const furKey = FUR_HEX[pet.furColor] ? pet.furColor : 'cream';
    if (furKey !== currentFur) {
      currentFur = furKey;
      const p = FUR_HEX[furKey];
      mats.main.color.setHex(p.main); mats.belly.color.setHex(p.belly);
      mats.dark.color.setHex(p.dark); mats.ear.color.setHex(p.ear);
    }

    const sp = ['cat', 'bunny', 'fox', 'dragon'].includes(pet.species) ? pet.species : 'cat';
    if (sp !== currentSpecies) {
      currentSpecies = sp;
      disposeObject3D(speciesEarsAnchor); speciesEarsAnchor.clear();
      disposeObject3D(speciesTailAnchor); speciesTailAnchor.clear();
      const parts = buildSpeciesParts(THREE, sp, mats);
      speciesEarsAnchor.add(parts.earsGroup);
      speciesTailAnchor.add(parts.tailGroup);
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
    const breathe = Math.sin(t * (isSleeping ? 1.7 : 2.9));
    const sx = (1 + fatFactor * 0.34) * (fx.squashX || 1);
    const sy = (1 + fatFactor * 0.12) * (fx.squashY || 1);
    const sz = 1 + fatFactor * 0.28;

    bodyGroup.scale.set(sx, sy + breathe * 0.025, sz);
    headGroup.scale.set(1 + fatFactor * 0.14, 1 + fatFactor * 0.05, 1 + fatFactor * 0.10);
    headGroup.position.y = 1.22 + fatFactor * 0.06 + breathe * 0.025;
    headGroup.rotation.y = (fx.shakeNo || 0) + (fx.headYaw || 0);
    headGroup.rotation.z = Math.sin(t * 1.4) * 0.035 + (fx.headRoll || 0);

    motionGroup.position.set(fx.dx || 0, fx.dy || 0, fx.dz || 0);
    motionGroup.rotation.set(fx.rotX || 0, fx.rotY || 0, (fx.rotZ || 0) + (fatFactor > 0.55 && !isSleeping ? Math.sin(t * 3.1) * 0.05 : 0));

    // Machanie łapkami i ogonkiem
    const pawWave = fx.excited ? Math.sin(t * 16) * 0.45 : Math.sin(t * 2.6) * 0.08;
    pawL.rotation.z = pawWave;
    pawR.rotation.z = -pawWave;
    speciesTailAnchor.rotation.y = Math.sin(t * (isSleeping ? 1.2 : 4.2)) * 0.32;

    // Powieki (mruganie, sen, mrużenie przy głaskaniu, puszczenie oczka)
    const autoBlink = (t % 4.4) > 4.25;
    const lookX = clamp(fx.lookX || 0, -0.045, 0.045, 0);
    const lookY = clamp(fx.lookY || 0, -0.035, 0.035, 0);

    eyes.forEach((eye, idx) => {
      eye.pupilGroup.position.set(isSleeping ? 0 : lookX, isSleeping ? 0 : lookY, 0.055);
      const closed = isSleeping || autoBlink || Boolean(fx.happySquint) || (Boolean(fx.winkRight) && idx === 1);
      const targetLid = closed ? 0.12 : (isTired ? -0.68 : -1.25);
      eye.lid.rotation.x += (targetLid - eye.lid.rotation.x) * Math.min(1, dt * 18);
    });

    // Buzia (otwarta przy jedzeniu / przeżuwaniu)
    const chewing = (fx.chewTimer || 0) > 0;
    const showOpen = Boolean(fx.mouthOpen) || chewing;
    smileGroup.visible = !showOpen;
    openMouth.visible = showOpen;
    if (chewing) {
      const m = 0.65 + Math.abs(Math.sin(t * 24)) * 0.55;
      openMouth.scale.set(1.05 * m, 1.15 * m, 0.5);
    } else if (showOpen) {
      openMouth.scale.set(1.15, 1.22, 0.5);
    }

    // Muchy krążące nad 3D kupkami
    poopPool.forEach((pm, pIdx) => {
      if (!pm.visible) return;
      pm.userData.flies.forEach((fly, fIdx) => {
        const a = t * (4.0 + fIdx * 1.1) + pIdx * 1.7 + fIdx * 2.1;
        fly.position.set(Math.cos(a) * (0.18 + fIdx * 0.04), 0.36 + Math.sin(a * 1.6) * 0.08 + fIdx * 0.04, Math.sin(a) * (0.18 + fIdx * 0.04));
      });
    });
  };

  markPetRole(petRoot, 'pet');

  return {
    petRoot, motionGroup, bodyGroup, headGroup, sockets,
    syncState, update,
    getMouthWorldPos() {
      const v = new THREE.Vector3();
      sockets.mouth.getWorldPosition(v);
      return v;
    }
  };
}
