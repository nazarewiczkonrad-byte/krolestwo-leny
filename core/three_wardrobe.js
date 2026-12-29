/**
 * Królestwo Leny v10.0 — 3D Szafa Supercell z grubym tuszem #090d1f & Skin Showcase
 * Krok 3 | Dopasowana idealnie do nowej głowy z grzywką i dużej prawej rękawicy Brawlera
 */

import { addToonOutline, disposeObject3D, getToonGradientMap } from './three_engine.js';

const INK = 0x090d1f;
function toonMat(THREE, toonMap, color, extra = null) { return new THREE.MeshToonMaterial({ color, gradientMap: toonMap, ...(extra || {}) }); }
function glowMat(THREE, color, em = color, emInt = 0.55, extra = null) { return new THREE.MeshStandardMaterial({ color, emissive: em, emissiveIntensity: emInt, roughness: 0.24, metalness: 0.22, ...(extra || {}) }); }

function makeHeart3D(THREE, color, sc = 1) {
  const g = new THREE.Group(); const m = glowMat(THREE, color, color, 0.45);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.055 * sc, 10, 8), m); s1.position.set(-0.036 * sc, 0.024 * sc, 0);
  const s2 = s1.clone(); s2.position.x = 0.036 * sc;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072 * sc, 0.11 * sc, 10), m); tip.rotation.x = Math.PI; tip.position.y = -0.044 * sc;
  g.add(s1, s2, tip); return g;
}

function buildHat(THREE, toonMap, hatId, sleepCap = false) {
  const g = new THREE.Group();
  if (sleepCap) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 10, 22), toonMat(THREE, toonMap, 0xf5f8ff)); rim.rotation.x = Math.PI * 0.5; rim.position.y = -0.02; rim.add(addToonOutline(THREE, rim.geometry, 1.07, INK));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 16), toonMat(THREE, toonMap, 0x3b82f6)); cone.position.set(0.11, 0.25, -0.04); cone.rotation.z = -0.46; cone.add(addToonOutline(THREE, cone.geometry, 1.07, INK));
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), toonMat(THREE, toonMap, 0xf5f8ff)); pom.position.set(0.29, 0.49, -0.06); pom.add(addToonOutline(THREE, pom.geometry, 1.09, INK));
    g.add(rim, cone, pom); return g;
  }
  if (hatId === 'hat_sakura') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 8, 22), toonMat(THREE, toonMap, 0x22c55e)); ring.rotation.x = Math.PI * 0.5; ring.position.y = 0.02; g.add(ring);
    const p1 = toonMat(THREE, toonMap, 0xff7ac6); const p2 = toonMat(THREE, toonMap, 0xffd1eb); const mid = glowMat(THREE, 0xffe454, 0xd99b00, 0.4);
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI * 2 * i) / 6; const fl = new THREE.Group(); fl.position.set(Math.cos(a) * 0.24, 0.06, Math.sin(a) * 0.24); fl.lookAt(Math.cos(a) * 1.2, 0.45, Math.sin(a) * 1.2);
      for (let p = 0; p < 5; p += 1) { const pa = (Math.PI * 2 * p) / 5; const pet = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), i % 2 === 0 ? p1 : p2); pet.scale.set(1.1, 1.1, 0.55); pet.position.set(Math.cos(pa) * 0.04, Math.sin(pa) * 0.04, 0); fl.add(pet); }
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mid); dot.position.z = 0.024; fl.add(dot); g.add(fl);
    }
    return g;
  }
  if (hatId === 'hat_bow') {
    const pink = toonMat(THREE, toonMap, 0xff3b94); const gold = glowMat(THREE, 0xffe44d, 0xd49600, 0.35);
    [-0.14, 0.14].forEach((x) => { const lp = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), pink); lp.scale.set(1.3, 0.85, 0.6); lp.position.set(x, 0.09, 0.04); lp.rotation.z = x < 0 ? 0.24 : -0.24; lp.add(addToonOutline(THREE, lp.geometry, 1.09, INK)); g.add(lp); });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), gold); knot.position.set(0, 0.09, 0.075); knot.add(addToonOutline(THREE, knot.geometry, 1.1, INK)); g.add(knot); return g;
  }
  if (hatId === 'hat_headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.052, 10, 28, Math.PI), toonMat(THREE, toonMap, 0x1e293b)); band.position.y = -0.42; band.add(addToonOutline(THREE, band.geometry, 1.06, INK));
    const led = glowMat(THREE, 0x38bdf8, 0x38bdf8, 0.95); const cupMat = toonMat(THREE, toonMap, 0x0f172a);
    [-0.56, 0.56].forEach((x) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.12, 16), cupMat); cup.rotation.z = Math.PI * 0.5; cup.position.set(x, -0.40, 0.02); cup.add(addToonOutline(THREE, cup.geometry, 1.07, INK));
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 8, 18), led); glow.rotation.y = Math.PI * 0.5; glow.position.set(x < 0 ? x - 0.065 : x + 0.065, -0.40, 0.02); g.add(cup, glow);
    });
    g.add(band); return g;
  }
  if (hatId === 'hat_wizard') {
    const wiz = toonMat(THREE, toonMap, 0x6d28d9); const gold = glowMat(THREE, 0xffe44d, 0xd49600, 0.35);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.05, 22), wiz); brim.position.y = 0.02; brim.add(addToonOutline(THREE, brim.geometry, 1.07, INK));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.66, 18), wiz); cone.position.set(0.04, 0.34, -0.02); cone.rotation.z = -0.18; cone.add(addToonOutline(THREE, cone.geometry, 1.07, INK));
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.036, 8, 20), gold); rib.rotation.x = Math.PI * 0.5; rib.position.y = 0.06;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), gold); star.position.set(0, 0.25, 0.20); star.add(addToonOutline(THREE, star.geometry, 1.1, INK));
    g.add(brim, cone, rib, star); return g;
  }
  if (hatId === 'hat_tiara' || hatId === 'hat_crown') {
    const isCr = hatId === 'hat_crown'; const gold = glowMat(THREE, isCr ? 0xffd836 : 0xffe894, 0xb88000, 0.32);
    const gem = glowMat(THREE, isCr ? 0xff2e6e : 0x38bdf8, isCr ? 0xd41c58 : 0x0284c7, 0.72);
    const baseR = isCr ? 0.24 : 0.22;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 1.1, baseR, isCr ? 0.17 : 0.11, 18), gold); base.position.y = isCr ? 0.10 : 0.06; base.add(addToonOutline(THREE, base.geometry, 1.08, INK)); g.add(base);
    const pts = isCr ? 6 : 3;
    for (let i = 0; i < pts; i += 1) {
      const a = isCr ? (Math.PI * 2 * i) / pts : (i - 1) * 0.55; const pk = new THREE.Mesh(new THREE.ConeGeometry(0.072, isCr ? 0.18 : 0.20, 8), gold); const rad = baseR * 0.92;
      pk.position.set(isCr ? Math.cos(a) * rad : Math.sin(a) * rad, isCr ? 0.24 : 0.17 + (i === 1 ? 0.05 : 0), isCr ? Math.sin(a) * rad : Math.cos(a) * rad); pk.add(addToonOutline(THREE, pk.geometry, 1.1, INK)); g.add(pk);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), gem); jewel.position.set(0, isCr ? 0.12 : 0.14, baseR + 0.032); g.add(jewel); return g;
  }
  return null;
}

function buildWings(THREE, wingsId) {
  if (!wingsId) return null;
  const cfg = {
    wings_butterfly: { c1: 0xff62b8, c2: 0xffe047, op: 0.94, em: 0xd94692 },
    wings_fairy:     { c1: 0x7dd3fc, c2: 0xf472b6, op: 0.84, em: 0x38bdf8 },
    wings_crystal:   { c1: 0x22d3ee, c2: 0xe0faff, op: 0.88, em: 0x0284c7 },
    wings_angel:     { c1: 0xffffff, c2: 0xfff3c4, op: 0.96, em: 0xc9b98b }
  }[wingsId];
  if (!cfg) return null;
  const g = new THREE.Group();
  const m1 = glowMat(THREE, cfg.c1, cfg.em, 0.3, { transparent: true, opacity: cfg.op });
  const m2 = glowMat(THREE, cfg.c2, cfg.em, 0.25, { transparent: true, opacity: cfg.op });
  const makeSide = (dir) => {
    const sg = new THREE.Group(); sg.position.set(dir * 0.10, 0.06, 0);
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.30, 14, 10), m1); up.scale.set(1.42, 0.8, 0.16); up.position.set(dir * 0.36, 0.18, -0.05); up.rotation.z = dir * 0.36; up.add(addToonOutline(THREE, up.geometry, 1.07, INK));
    const lo = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), m2); lo.scale.set(1.18, 0.72, 0.15); lo.position.set(dir * 0.28, -0.10, -0.04); lo.rotation.z = dir * -0.25; lo.add(addToonOutline(THREE, lo.geometry, 1.07, INK));
    sg.add(up, lo); return sg;
  };
  const wL = makeSide(-1); const wR = makeSide(1); g.add(wL, wR); g.userData.wings = [wL, wR]; return g;
}

function buildHandItem(THREE, toonMap, handId) {
  if (!handId) return null;
  const g = new THREE.Group();
  if (handId === 'hand_balloon') {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.50, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); str.position.y = 0.25;
    const bal = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 14), toonMat(THREE, toonMap, 0xff3b8b)); bal.scale.set(0.95, 1.15, 0.95); bal.position.y = 0.62; bal.add(addToonOutline(THREE, bal.geometry, 1.08, INK));
    g.add(str, bal); return g;
  }
  if (handId === 'hand_lantern') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), glowMat(THREE, 0xffe047, 0xb88000, 0.2)); rod.position.y = 0.12;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), glowMat(THREE, 0xff4d3d, 0xff7b29, 0.85)); body.position.set(0.08, 0.17, 0); body.add(addToonOutline(THREE, body.geometry, 1.08, INK));
    g.add(rod, body); return g;
  }
  if (handId === 'hand_wand') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.48, 8), toonMat(THREE, toonMap, 0xa855f7)); stick.position.set(0.06, 0.18, 0); stick.rotation.z = -0.32; stick.add(addToonOutline(THREE, stick.geometry, 1.09, INK));
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glowMat(THREE, 0xffe84d, 0xffb300, 0.9)); star.position.set(0.14, 0.44, 0); star.add(addToonOutline(THREE, star.geometry, 1.1, INK));
    g.add(stick, star); return g;
  }
  if (handId === 'hand_sword') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 8), toonMat(THREE, toonMap, 0x78350f));
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.06), glowMat(THREE, 0xffe047, 0xb88000, 0.35)); guard.position.y = 0.09; guard.add(addToonOutline(THREE, guard.geometry, 1.09, INK));
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.48, 0.03), glowMat(THREE, 0x38bdf8, 0x38bdf8, 0.5)); blade.position.y = 0.34; blade.add(addToonOutline(THREE, blade.geometry, 1.09, INK));
    g.add(hilt, guard, blade); g.rotation.z = -0.32; return g;
  }
  return null;
}

function buildAura(THREE, auraId) {
  if (!auraId) return null;
  const g = new THREE.Group(); const items = [];
  if (auraId === 'aura_stars') {
    const m = glowMat(THREE, 0xffe454, 0xffb300, 0.85);
    for (let i = 0; i < 6; i += 1) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), m); items.push({ mesh: s, idx: i, r: 1.0, baseY: 0.48 + (i % 3) * 0.38 }); g.add(s); }
  } else if (auraId === 'aura_hearts') {
    for (let i = 0; i < 6; i += 1) { const h = makeHeart3D(THREE, i % 2 === 0 ? 0xff4d94 : 0xff9ec7, 1.15); items.push({ mesh: h, idx: i, r: 1.02, baseY: 0.50 + (i % 3) * 0.36 }); g.add(h); }
  } else if (auraId === 'aura_rainbow') {
    [0xff5c8a, 0xffe047, 0x4ade80, 0x38bdf8].forEach((c, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.88 + i * 0.10, 0.028, 8, 36), glowMat(THREE, c, c, 0.72)); r.rotation.x = Math.PI * 0.5; r.position.y = 0.14 + i * 0.07; g.add(r); });
  } else if (auraId === 'aura_legend') {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.042, 10, 40), glowMat(THREE, 0xffd836, 0xffa800, 0.92)); r1.rotation.x = Math.PI * 0.5; r1.position.y = 0.12;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.028, 8, 36), glowMat(THREE, 0xc084fc, 0x9b4dff, 0.85)); r2.rotation.x = Math.PI * 0.5; r2.position.y = 0.28; g.add(r1, r2);
    const cm = glowMat(THREE, 0xffe86b, 0xffb300, 0.85);
    for (let i = 0; i < 8; i += 1) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), cm); items.push({ mesh: c, idx: i, r: 1.08, baseY: 0.38 + (i % 4) * 0.34 }); g.add(c); }
  }
  g.userData.orbitItems = items; return g;
}

export function createThreeWardrobe(viewport, petRig) {
  const { THREE } = viewport; const toonMap = getToonGradientMap(THREE); const { sockets } = petRig;
  let lastKeys = { hat: '', wings: '', hand: '', aura: '' }; let activeWings = null; let activeAura = null; let activeHand = null;
  const swapSocket = (slotKey, nextKey, socketGroup, builderFn) => {
    if (lastKeys[slotKey] === nextKey) return false; lastKeys[slotKey] = nextKey;
    disposeObject3D(socketGroup); socketGroup.clear(); const built = builderFn(); if (built) socketGroup.add(built); return built;
  };
  const syncState = (pet, room = 'play') => {
    if (!pet) return; const eq = pet.equipped || {};
    const sleepCap = Boolean(pet.isSleeping) && room === 'sleep'; const hatKey = sleepCap ? '__sleepcap__' : (eq.hat || '');
    swapSocket('hat', hatKey, sockets.hat, () => (hatKey ? buildHat(THREE, toonMap, eq.hat, sleepCap) : null));
    const wRes = swapSocket('wings', eq.wings || '', sockets.back, () => (eq.wings ? buildWings(THREE, eq.wings) : null)); if (wRes !== false) activeWings = wRes;
    const hRes = swapSocket('hand', eq.hand || '', sockets.hand, () => (eq.hand ? buildHandItem(THREE, toonMap, eq.hand) : null)); if (hRes !== false) activeHand = hRes;
    const aRes = swapSocket('aura', eq.aura || '', sockets.aura, () => (eq.aura ? buildAura(THREE, eq.aura) : null)); if (aRes !== false) activeAura = aRes;
  };
  const update = (dt, t, isSleeping = false) => {
    if (activeWings?.userData?.wings) { const flap = isSleeping ? 0.08 : Math.sin(t * 5.2) * 0.36; activeWings.userData.wings[0].rotation.y = -0.25 - flap; activeWings.userData.wings[1].rotation.y = 0.25 + flap; }
    if (activeHand && lastKeys.hand === 'hand_balloon') activeHand.rotation.z = Math.sin(t * 2.4) * 0.14;
    if (activeAura) {
      activeAura.rotation.y += dt * 0.95; const items = activeAura.userData.orbitItems || [];
      items.forEach((it) => { const a = (Math.PI * 2 * it.idx) / items.length + t * 0.7; it.mesh.position.set(Math.cos(a) * it.r, it.baseY + Math.sin(t * 3.1 + it.idx) * 0.14, Math.sin(a) * it.r); it.mesh.rotation.y += dt * 2.4; });
    }
  };
  return { syncState, update, triggerSkinShowcase() { viewport.spinShowcase(10.5); } };
}
