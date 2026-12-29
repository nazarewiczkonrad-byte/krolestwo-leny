/**
 * Królestwo Leny — Pełna 3D Szafa Akcesoriów & Efekt „Brawl Stars Skin Showcase” (v8.0)
 * Krok 4 | 100% zgodność ze wszystkimi ID czapek, skrzydełek, łapki i aur z core/pou.js
 */

import { addToonOutline, disposeObject3D } from './three_engine.js';

function mat(THREE, color, rough = 0.42, metal = 0.08, em = 0x000000, emInt = 0, extra = null) {
  return new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal,
    emissive: em, emissiveIntensity: emInt, ...(extra || {})
  });
}

function makeHeart3D(THREE, color, sc = 1) {
  const g = new THREE.Group();
  const m = mat(THREE, color, 0.3, 0.08, color, 0.35);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.055 * sc, 10, 8), m); s1.position.set(-0.036 * sc, 0.024 * sc, 0);
  const s2 = s1.clone(); s2.position.x = 0.036 * sc;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072 * sc, 0.11 * sc, 10), m);
  tip.rotation.x = Math.PI; tip.position.y = -0.044 * sc;
  g.add(s1, s2, tip);
  return g;
}

function buildHat(THREE, hatId, sleepCap = false) {
  const g = new THREE.Group();
  if (sleepCap) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 10, 22), mat(THREE, 0xf2f6ff, 0.78));
    rim.rotation.x = Math.PI * 0.5; rim.position.y = -0.02;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.66, 16), mat(THREE, 0x4b5ab8, 0.65));
    cone.position.set(0.12, 0.27, -0.04); cone.rotation.z = -0.45; cone.castShadow = true;
    cone.add(addToonOutline(THREE, cone.geometry, 1.06));
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), mat(THREE, 0xf2f6ff, 0.78));
    pom.position.set(0.31, 0.53, -0.06);
    g.add(rim, cone, pom);
    return g;
  }

  if (hatId === 'hat_sakura') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 8, 22), mat(THREE, 0x52c77b, 0.6));
    ring.rotation.x = Math.PI * 0.5; ring.position.y = 0.01;
    g.add(ring);
    const p1 = mat(THREE, 0xff9ec7, 0.45); const p2 = mat(THREE, 0xffd1e6, 0.45);
    const mid = mat(THREE, 0xffe469, 0.35, 0.1, 0xd99e00, 0.25);
    for (let i = 0; i < 7; i += 1) {
      const a = (Math.PI * 2 * i) / 7;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), i % 2 === 0 ? p1 : p2);
      fl.scale.set(1.15, 0.65, 1.15); fl.position.set(Math.cos(a) * 0.35, 0.05, Math.sin(a) * 0.35);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mid); dot.position.y = 0.04; fl.add(dot);
      g.add(fl);
    }
    return g;
  }

  if (hatId === 'hat_bow') {
    const pink = mat(THREE, 0xff629a, 0.42);
    const gold = mat(THREE, 0xffd75e, 0.3, 0.25);
    [-0.14, 0.14].forEach((x) => {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), pink);
      loop.scale.set(1.3, 0.85, 0.62); loop.position.set(x, 0.08, 0.04); loop.rotation.z = x < 0 ? 0.22 : -0.22;
      loop.add(addToonOutline(THREE, loop.geometry, 1.07));
      g.add(loop);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), gold);
    knot.position.set(0, 0.08, 0.07);
    g.add(knot);
    return g;
  }

  if (hatId === 'hat_headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 10, 28, Math.PI), mat(THREE, 0x262e4d, 0.35, 0.2));
    band.position.y = -0.45;
    const led = mat(THREE, 0x4be3ff, 0.2, 0.1, 0x32d6ff, 0.85);
    const cupMat = mat(THREE, 0x1e2540, 0.35, 0.2);
    [-0.57, 0.57].forEach((x) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16), cupMat);
      cup.rotation.z = Math.PI * 0.5; cup.position.set(x, -0.42, 0.02);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 18), led);
      glow.rotation.y = Math.PI * 0.5; glow.position.set(x < 0 ? x - 0.065 : x + 0.065, -0.42, 0.02);
      g.add(cup, glow);
    });
    g.add(band);
    return g;
  }

  if (hatId === 'hat_wizard') {
    const wiz = mat(THREE, 0x49359e, 0.52);
    const gold = mat(THREE, 0xffd754, 0.28, 0.25, 0xd99b00, 0.3);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.55, 0.05, 22), wiz);
    brim.position.y = 0.0; brim.castShadow = true; brim.add(addToonOutline(THREE, brim.geometry, 1.05));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 18), wiz);
    cone.position.set(0.05, 0.36, -0.02); cone.rotation.z = -0.14; cone.castShadow = true;
    cone.add(addToonOutline(THREE, cone.geometry, 1.05));
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.036, 8, 20), gold);
    ribbon.rotation.x = Math.PI * 0.5; ribbon.position.y = 0.05;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), gold);
    star.position.set(0, 0.28, 0.24);
    g.add(brim, cone, ribbon, star);
    return g;
  }

  if (hatId === 'hat_tiara' || hatId === 'hat_crown') {
    const isCrown = hatId === 'hat_crown';
    const gold = mat(THREE, isCrown ? 0xffcf40 : 0xffe699, 0.24, 0.45, 0xb88200, 0.22);
    const gem = mat(THREE, isCrown ? 0xff3b78 : 0x52e2ff, 0.15, 0.2, isCrown ? 0xd41c58 : 0x26b8e6, 0.6);
    const baseR = isCrown ? 0.28 : 0.25;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 1.08, baseR, isCrown ? 0.18 : 0.11, 18), gold);
    base.position.y = isCrown ? 0.10 : 0.06; base.castShadow = true;
    base.add(addToonOutline(THREE, base.geometry, 1.06));
    g.add(base);
    const pts = isCrown ? 6 : 3;
    for (let i = 0; i < pts; i += 1) {
      const a = isCrown ? (Math.PI * 2 * i) / pts : (i - 1) * 0.55;
      const pk = new THREE.Mesh(new THREE.ConeGeometry(0.075, isCrown ? 0.18 : 0.20, 8), gold);
      const rad = baseR * 0.92;
      const x = isCrown ? Math.cos(a) * rad : Math.sin(a) * rad;
      const z = isCrown ? Math.sin(a) * rad : Math.cos(a) * rad;
      pk.position.set(x, isCrown ? 0.24 : 0.17 + (i === 1 ? 0.05 : 0), z);
      g.add(pk);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), gem);
    jewel.position.set(0, isCrown ? 0.12 : 0.14, baseR + 0.03);
    g.add(jewel);
    return g;
  }
  return null;
}

function buildWings(THREE, wingsId) {
  if (!wingsId) return null;
  const g = new THREE.Group();
  const cfg = {
    wings_butterfly: { c1: 0xff80c2, c2: 0xffe066, op: 0.90, em: 0xd94c93 },
    wings_fairy:     { c1: 0x99f2ff, c2: 0xffb3ec, op: 0.72, em: 0x4fc3ff },
    wings_crystal:   { c1: 0x5ce8ff, c2: 0xd9faff, op: 0.82, em: 0x22b5e6 },
    wings_angel:     { c1: 0xffffff, c2: 0xfff5e0, op: 0.95, em: 0xd4c7a1 }
  }[wingsId];
  if (!cfg) return null;

  const m1 = mat(THREE, cfg.c1, 0.28, 0.15, cfg.em, 0.25, { transparent: true, opacity: cfg.op });
  const m2 = mat(THREE, cfg.c2, 0.32, 0.12, cfg.em, 0.2, { transparent: true, opacity: cfg.op });

  const makeSide = (dir) => {
    const sg = new THREE.Group(); sg.position.set(dir * 0.12, 0.06, 0);
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), m1);
    up.scale.set(1.35, 0.78, 0.16); up.position.set(dir * 0.34, 0.16, -0.05); up.rotation.z = dir * 0.35;
    const lo = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), m2);
    lo.scale.set(1.15, 0.70, 0.15); lo.position.set(dir * 0.26, -0.10, -0.04); lo.rotation.z = dir * -0.25;
    sg.add(up, lo);
    return sg;
  };
  const wingL = makeSide(-1); const wingR = makeSide(1);
  g.add(wingL, wingR);
  g.userData.wings = [wingL, wingR];
  return g;
}

function buildHandItem(THREE, handId) {
  if (!handId) return null;
  const g = new THREE.Group();
  if (handId === 'hand_balloon') {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.56, 6), mat(THREE, 0xffffff, 0.5));
    str.position.y = 0.28;
    const bal = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 14), mat(THREE, 0xff5999, 0.22, 0.1));
    bal.scale.set(0.95, 1.15, 0.95); bal.position.y = 0.68; bal.castShadow = true;
    bal.add(addToonOutline(THREE, bal.geometry, 1.06));
    g.add(str, bal);
    return g;
  }
  if (handId === 'hand_lantern') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 8), mat(THREE, 0xd4a24c, 0.35, 0.3));
    rod.position.set(0.06, 0.12, 0); rod.rotation.z = -0.3;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), mat(THREE, 0xff594d, 0.35, 0.05, 0xff7b29, 0.75));
    body.scale.set(1.0, 1.15, 1.0); body.position.set(0.14, 0.06, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), mat(THREE, 0xffd54f, 0.3, 0.3));
    cap.position.set(0.14, 0.22, 0);
    g.add(rod, body, cap);
    return g;
  }
  if (handId === 'hand_wand') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.50, 8), mat(THREE, 0x9b66ff, 0.35, 0.15));
    stick.position.set(0.08, 0.18, 0.06); stick.rotation.z = -0.35;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat(THREE, 0xffe45e, 0.2, 0.2, 0xffbf00, 0.75));
    star.position.set(0.18, 0.44, 0.06);
    g.add(stick, star);
    return g;
  }
  if (handId === 'hand_sword') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 8), mat(THREE, 0x5c3e26, 0.6));
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.055), mat(THREE, 0xffd24d, 0.25, 0.4));
    guard.position.y = 0.09;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.44, 0.025), mat(THREE, 0x8ce8ff, 0.18, 0.35, 0x45caff, 0.35));
    blade.position.y = 0.33;
    g.add(hilt, guard, blade);
    g.position.set(0.08, 0.04, 0.06); g.rotation.z = -0.35;
    return g;
  }
  return null;
}

function buildAura(THREE, auraId) {
  if (!auraId) return null;
  const g = new THREE.Group();
  const items = [];
  if (auraId === 'aura_stars') {
    const m = mat(THREE, 0xffe45e, 0.2, 0.2, 0xffbf00, 0.75);
    for (let i = 0; i < 6; i += 1) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), m);
      items.push({ mesh: s, idx: i, r: 0.96, baseY: 0.45 + (i % 3) * 0.38 });
      g.add(s);
    }
  } else if (auraId === 'aura_hearts') {
    for (let i = 0; i < 6; i += 1) {
      const h = makeHeart3D(THREE, i % 2 === 0 ? 0xff6ea8 : 0xff9ec7, 1.15);
      items.push({ mesh: h, idx: i, r: 0.98, baseY: 0.48 + (i % 3) * 0.36 });
      g.add(h);
    }
  } else if (auraId === 'aura_rainbow') {
    [0xff6991, 0xffd54f, 0x5ee89b, 0x54ccff].forEach((c, i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.86 + i * 0.10, 0.024, 8, 36), mat(THREE, c, 0.25, 0.1, c, 0.65));
      r.rotation.x = Math.PI * 0.5; r.position.y = 0.14 + i * 0.07;
      g.add(r);
    });
  } else if (auraId === 'aura_legend') {
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.036, 10, 40), mat(THREE, 0xffd540, 0.2, 0.3, 0xffaa00, 0.85));
    ring1.rotation.x = Math.PI * 0.5; ring1.position.y = 0.12;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.024, 8, 36), mat(THREE, 0xb870ff, 0.2, 0.2, 0x9b4dff, 0.8));
    ring2.rotation.x = Math.PI * 0.5; ring2.position.y = 0.28;
    g.add(ring1, ring2);
    const cm = mat(THREE, 0xffe46b, 0.15, 0.3, 0xffb300, 0.8);
    for (let i = 0; i < 8; i += 1) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), cm);
      items.push({ mesh: c, idx: i, r: 1.06, baseY: 0.38 + (i % 4) * 0.34 });
      g.add(c);
    }
  }
  g.userData.orbitItems = items;
  return g;
}

export function createThreeWardrobe(viewport, petRig) {
  const { THREE } = viewport;
  const { sockets } = petRig;
  let lastKeys = { hat: '', wings: '', hand: '', aura: '' };
  let activeWings = null;
  let activeAura = null;
  let activeHand = null;

  const swapSocket = (slotKey, nextKey, socketGroup, builderFn) => {
    if (lastKeys[slotKey] === nextKey) return false;
    lastKeys[slotKey] = nextKey;
    disposeObject3D(socketGroup);
    socketGroup.clear();
    const built = builderFn();
    if (built) socketGroup.add(built);
    return built;
  };

  const syncState = (pet, room = 'play') => {
    if (!pet) return;
    const eq = pet.equipped || {};
    const sleepCap = Boolean(pet.isSleeping) && room === 'sleep';
    const hatKey = sleepCap ? '__sleepcap__' : (eq.hat || '');
    swapSocket('hat', hatKey, sockets.hat, () => (hatKey ? buildHat(THREE, eq.hat, sleepCap) : null));

    const wKey = eq.wings || '';
    const wRes = swapSocket('wings', wKey, sockets.back, () => (wKey ? buildWings(THREE, wKey) : null));
    if (wRes !== false) activeWings = wRes;

    const hKey = eq.hand || '';
    const hRes = swapSocket('hand', hKey, sockets.hand, () => (hKey ? buildHandItem(THREE, hKey) : null));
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
    if (activeHand && lastKeys.hand === 'hand_balloon') {
      activeHand.rotation.z = Math.sin(t * 2.4) * 0.14;
    }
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

  return {
    syncState,
    update,
    triggerSkinShowcase() { viewport.spinShowcase(10.5); }
  };
}
