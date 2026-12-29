/**
 * Królestwo Leny v8.1 — 3D Szafa Cel-Shaded w stylu Brawl Stars & Skin Showcase
 * Overhaul Krok B | Idealnie dopasowana między dużymi uszami i w uniesionej łapce bohatera
 */

import { addToonOutline, disposeObject3D, getToonGradientMap } from './three_engine.js';

function toonMat(THREE, toonMap, color, extra = null) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonMap, ...(extra || {}) });
}

function glowMat(THREE, color, em = color, emInt = 0.55, extra = null) {
  return new THREE.MeshStandardMaterial({ color, emissive: em, emissiveIntensity: emInt, roughness: 0.25, metalness: 0.2, ...(extra || {}) });
}

function makeHeart3D(THREE, color, sc = 1) {
  const g = new THREE.Group();
  const m = glowMat(THREE, color, color, 0.4);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.055 * sc, 10, 8), m); s1.position.set(-0.036 * sc, 0.024 * sc, 0);
  const s2 = s1.clone(); s2.position.x = 0.036 * sc;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072 * sc, 0.11 * sc, 10), m);
  tip.rotation.x = Math.PI; tip.position.y = -0.044 * sc;
  g.add(s1, s2, tip);
  return g;
}

function buildHat(THREE, toonMap, hatId, sleepCap = false) {
  const g = new THREE.Group();
  if (sleepCap) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 10, 22), toonMat(THREE, toonMap, 0xf5f8ff));
    rim.rotation.x = Math.PI * 0.5; rim.position.y = -0.02;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.60, 16), toonMat(THREE, toonMap, 0x4a5cd4));
    cone.position.set(0.11, 0.25, -0.04); cone.rotation.z = -0.46; cone.add(addToonOutline(THREE, cone.geometry, 1.07));
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), toonMat(THREE, toonMap, 0xf5f8ff));
    pom.position.set(0.29, 0.48, -0.06);
    g.add(rim, cone, pom); return g;
  }

  if (hatId === 'hat_sakura') {
    // Zgrabny wianek siedzący MIĘDZY uszami z prawdziwymi 5-płatkowymi kwiatkami!
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 22), toonMat(THREE, toonMap, 0x45d678));
    ring.rotation.x = Math.PI * 0.5; ring.position.y = 0.01;
    g.add(ring);
    const p1 = toonMat(THREE, toonMap, 0xff85bc); const p2 = toonMat(THREE, toonMap, 0xffc7e2);
    const mid = glowMat(THREE, 0xffe454, 0xd99b00, 0.35);
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI * 2 * i) / 6;
      const fl = new THREE.Group();
      fl.position.set(Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24);
      fl.lookAt(Math.cos(a) * 1.2, 0.45, Math.sin(a) * 1.2);
      for (let p = 0; p < 5; p += 1) {
        const pa = (Math.PI * 2 * p) / 5;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), i % 2 === 0 ? p1 : p2);
        pet.scale.set(1.1, 1.1, 0.55); pet.position.set(Math.cos(pa) * 0.038, Math.sin(pa) * 0.038, 0);
        fl.add(pet);
      }
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), mid); dot.position.z = 0.022; fl.add(dot);
      g.add(fl);
    }
    return g;
  }

  if (hatId === 'hat_bow') {
    const pink = toonMat(THREE, toonMap, 0xff5294);
    const gold = glowMat(THREE, 0xffe04d, 0xd49600, 0.3);
    [-0.13, 0.13].forEach((x) => {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), pink);
      loop.scale.set(1.28, 0.84, 0.6); loop.position.set(x, 0.08, 0.05); loop.rotation.z = x < 0 ? 0.24 : -0.24;
      loop.add(addToonOutline(THREE, loop.geometry, 1.07)); g.add(loop);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), gold); knot.position.set(0, 0.08, 0.08);
    g.add(knot); return g;
  }

  if (hatId === 'hat_headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.048, 10, 28, Math.PI), toonMat(THREE, toonMap, 0x26325e));
    band.position.y = -0.44;
    const led = glowMat(THREE, 0x4be8ff, 0x32d6ff, 0.9);
    const cupMat = toonMat(THREE, toonMap, 0x1c254a);
    [-0.54, 0.54].forEach((x) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.11, 16), cupMat);
      cup.rotation.z = Math.PI * 0.5; cup.position.set(x, -0.42, 0.02);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 8, 18), led);
      glow.rotation.y = Math.PI * 0.5; glow.position.set(x < 0 ? x - 0.06 : x + 0.06, -0.42, 0.02);
      g.add(cup, glow);
    });
    g.add(band); return g;
  }

  if (hatId === 'hat_wizard') {
    const wiz = toonMat(THREE, toonMap, 0x5638b8);
    const gold = glowMat(THREE, 0xffe04d, 0xd49600, 0.35);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.39, 0.045, 22), wiz);
    brim.position.y = 0.01; brim.add(addToonOutline(THREE, brim.geometry, 1.06));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 18), wiz);
    cone.position.set(0.04, 0.31, -0.02); cone.rotation.z = -0.16; cone.add(addToonOutline(THREE, cone.geometry, 1.06));
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.032, 8, 20), gold);
    ribbon.rotation.x = Math.PI * 0.5; ribbon.position.y = 0.05;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), gold); star.position.set(0, 0.24, 0.19);
    g.add(brim, cone, ribbon, star); return g;
  }

  if (hatId === 'hat_tiara' || hatId === 'hat_crown') {
    const isCrown = hatId === 'hat_crown';
    const gold = glowMat(THREE, isCrown ? 0xffd43b : 0xffe894, 0xb88000, 0.28);
    const gem = glowMat(THREE, isCrown ? 0xff3b78 : 0x4ee2ff, isCrown ? 0xd41c58 : 0x22b5e6, 0.65);
    const baseR = isCrown ? 0.23 : 0.21;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 1.08, baseR, isCrown ? 0.16 : 0.10, 18), gold);
    base.position.y = isCrown ? 0.09 : 0.05; base.add(addToonOutline(THREE, base.geometry, 1.07));
    g.add(base);
    const pts = isCrown ? 6 : 3;
    for (let i = 0; i < pts; i += 1) {
      const a = isCrown ? (Math.PI * 2 * i) / pts : (i - 1) * 0.55;
      const pk = new THREE.Mesh(new THREE.ConeGeometry(0.068, isCrown ? 0.17 : 0.19, 8), gold);
      const rad = baseR * 0.92;
      pk.position.set(isCrown ? Math.cos(a) * rad : Math.sin(a) * rad, isCrown ? 0.22 : 0.16 + (i === 1 ? 0.05 : 0), isCrown ? Math.sin(a) * rad : Math.cos(a) * rad);
      g.add(pk);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), gem);
    jewel.position.set(0, isCrown ? 0.11 : 0.13, baseR + 0.03); g.add(jewel);
    return g;
  }
  return null;
}

function buildWings(THREE, wingsId) {
  if (!wingsId) return null;
  const g = new THREE.Group();
  const cfg = {
    wings_butterfly: { c1: 0xff75be, c2: 0xffe054, op: 0.92, em: 0xd94692 },
    wings_fairy:     { c1: 0x8ef2ff, c2: 0xffa8eb, op: 0.78, em: 0x45c4ff },
    wings_crystal:   { c1: 0x4ce8ff, c2: 0xd4faff, op: 0.86, em: 0x1eb0e6 },
    wings_angel:     { c1: 0xffffff, c2: 0xfff5db, op: 0.96, em: 0xd4c7a1 }
  }[wingsId];
  if (!cfg) return null;
  const m1 = glowMat(THREE, cfg.c1, cfg.em, 0.3, { transparent: true, opacity: cfg.op });
  const m2 = glowMat(THREE, cfg.c2, cfg.em, 0.25, { transparent: true, opacity: cfg.op });

  const makeSide = (dir) => {
    const sg = new THREE.Group(); sg.position.set(dir * 0.10, 0.06, 0);
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), m1);
    up.scale.set(1.38, 0.78, 0.16); up.position.set(dir * 0.34, 0.16, -0.05); up.rotation.z = dir * 0.36;
    const lo = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), m2);
    lo.scale.set(1.15, 0.70, 0.15); lo.position.set(dir * 0.26, -0.10, -0.04); lo.rotation.z = dir * -0.25;
    sg.add(up, lo); return sg;
  };
  const wingL = makeSide(-1); const wingR = makeSide(1);
  g.add(wingL, wingR); g.userData.wings = [wingL, wingR];
  return g;
}

function buildHandItem(THREE, toonMap, handId) {
  if (!handId) return null;
  const g = new THREE.Group();
  if (handId === 'hand_balloon') {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.48, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    str.position.y = 0.24;
    const bal = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), toonMat(THREE, toonMap, 0xff4f94));
    bal.scale.set(0.95, 1.15, 0.95); bal.position.y = 0.60; bal.add(addToonOutline(THREE, bal.geometry, 1.07));
    g.add(str, bal); return g;
  }
  if (handId === 'hand_lantern') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), glowMat(THREE, 0xffd54f, 0xb88000, 0.2)); rod.position.y = 0.11;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), glowMat(THREE, 0xff594d, 0xff7b29, 0.8)); body.position.set(0.08, 0.16, 0);
    g.add(rod, body); return g;
  }
  if (handId === 'hand_wand') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.46, 8), toonMat(THREE, toonMap, 0x9b5eff));
    stick.position.set(0.06, 0.18, 0); stick.rotation.z = -0.32;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), glowMat(THREE, 0xffe454, 0xffb300, 0.85));
    star.position.set(0.14, 0.42, 0);
    g.add(stick, star); return g;
  }
  if (handId === 'hand_sword') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), toonMat(THREE, toonMap, 0x5c3e26));
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.055), glowMat(THREE, 0xffd447, 0xb88000, 0.3)); guard.position.y = 0.08;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.44, 0.028), glowMat(THREE, 0x7ae8ff, 0x38c4ff, 0.45)); blade.position.y = 0.31;
    g.add(hilt, guard, blade); g.rotation.z = -0.32; return g;
  }
  return null;
}

function buildAura(THREE, auraId) {
  if (!auraId) return null;
  const g = new THREE.Group();
  const items = [];
  if (auraId === 'aura_stars') {
    const m = glowMat(THREE, 0xffe454, 0xffb300, 0.8);
    for (let i = 0; i < 6; i += 1) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), m);
      items.push({ mesh: s, idx: i, r: 0.96, baseY: 0.48 + (i % 3) * 0.38 }); g.add(s);
    }
  } else if (auraId === 'aura_hearts') {
    for (let i = 0; i < 6; i += 1) {
      const h = makeHeart3D(THREE, i % 2 === 0 ? 0xff62a0 : 0xff9ec7, 1.15);
      items.push({ mesh: h, idx: i, r: 0.98, baseY: 0.50 + (i % 3) * 0.36 }); g.add(h);
    }
  } else if (auraId === 'aura_rainbow') {
    [0xff6991, 0xffd54f, 0x5ee89b, 0x54ccff].forEach((c, i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.86 + i * 0.10, 0.025, 8, 36), glowMat(THREE, c, c, 0.7));
      r.rotation.x = Math.PI * 0.5; r.position.y = 0.14 + i * 0.07; g.add(r);
    });
  } else if (auraId === 'aura_legend') {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.038, 10, 40), glowMat(THREE, 0xffd540, 0xffa800, 0.9));
    r1.rotation.x = Math.PI * 0.5; r1.position.y = 0.12;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.026, 8, 36), glowMat(THREE, 0xb870ff, 0x9b4dff, 0.85));
    r2.rotation.x = Math.PI * 0.5; r2.position.y = 0.28; g.add(r1, r2);
    const cm = glowMat(THREE, 0xffe46b, 0xffb300, 0.85);
    for (let i = 0; i < 8; i += 1) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), cm);
      items.push({ mesh: c, idx: i, r: 1.06, baseY: 0.38 + (i % 4) * 0.34 }); g.add(c);
    }
  }
  g.userData.orbitItems = items;
  return g;
}

export function createThreeWardrobe(viewport, petRig) {
  const { THREE } = viewport;
  const toonMap = getToonGradientMap(THREE);
  const { sockets } = petRig;
  let lastKeys = { hat: '', wings: '', hand: '', aura: '' };
  let activeWings = null; let activeAura = null; let activeHand = null;

  const swapSocket = (slotKey, nextKey, socketGroup, builderFn) => {
    if (lastKeys[slotKey] === nextKey) return false;
    lastKeys[slotKey] = nextKey;
    disposeObject3D(socketGroup); socketGroup.clear();
    const built = builderFn();
    if (built) socketGroup.add(built);
    return built;
  };

  const syncState = (pet, room = 'play') => {
    if (!pet) return;
    const eq = pet.equipped || {};
    const sleepCap = Boolean(pet.isSleeping) && room === 'sleep';
    const hatKey = sleepCap ? '__sleepcap__' : (eq.hat || '');
    swapSocket('hat', hatKey, sockets.hat, () => (hatKey ? buildHat(THREE, toonMap, eq.hat, sleepCap) : null));

    const wKey = eq.wings || '';
    const wRes = swapSocket('wings', wKey, sockets.back, () => (wKey ? buildWings(THREE, wKey) : null));
    if (wRes !== false) activeWings = wRes;

    const hKey = eq.hand || '';
    const hRes = swapSocket('hand', hKey, sockets.hand, () => (hKey ? buildHandItem(THREE, toonMap, hKey) : null));
    if (hRes !== false) activeHand = hRes;

    const aKey = eq.aura || '';
    const aRes = swapSocket('aura', aKey, sockets.aura, () => (aKey ? buildAura(THREE, aKey) : null));
    if (aRes !== false) activeAura = aRes;
  };

  const update = (dt, t, isSleeping = false) => {
    if (activeWings?.userData?.wings) {
      const flap = isSleeping ? 0.08 : Math.sin(t * 5.2) * 0.36;
      activeWings.userData.wings[0].rotation.y = -0.25 - flap;
      activeWings.userData.wings[1].rotation.y = 0.25 + flap;
    }
    if (activeHand && lastKeys.hand === 'hand_balloon') activeHand.rotation.z = Math.sin(t * 2.4) * 0.14;
    if (activeAura) {
      activeAura.rotation.y += dt * 0.95;
      const items = activeAura.userData.orbitItems || [];
      items.forEach((it) => {
        const a = (Math.PI * 2 * it.idx) / items.length + t * 0.7;
        it.mesh.position.set(Math.cos(a) * it.r, it.baseY + Math.sin(t * 3.1 + it.idx) * 0.14, Math.sin(a) * it.r);
        it.mesh.rotation.y += dt * 2.4;
      });
    }
  };

  return { syncState, update, triggerSkinShowcase() { viewport.spinShowcase(10.5); } };
}
