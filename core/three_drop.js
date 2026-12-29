/**
 * Królestwo Leny — 3D Gwiezdny Drop w stylu Brawl Stars (Starr Drop 3D) (v8.0)
 * Krok 8 | 3D Gwiazda z obrysem, pęknięciami, falą uderzeniową i eksplozją 36 kryształków
 */

import { clamp } from './storage.js';
import { createThreeViewport, addToonOutline } from './three_engine.js';

const TIER_PALETTES = Object.freeze([
  { main: 0x3ee67c, em: 0x16803e, rim: 0x7affad, ray: 0x4ade80 }, // 0 ZWYKŁY
  { main: 0x4ca8ff, em: 0x185cb8, rim: 0x8ce2ff, ray: 0x60a5fa }, // 1 NIEZWYKŁY
  { main: 0xc575ff, em: 0x6b21a8, rim: 0xe6b8ff, ray: 0xc084fc }, // 2 EPICKI
  { main: 0xff547c, em: 0xa6143b, rim: 0xff9eb8, ray: 0xfb7185 }, // 3 MITYCZNY
  { main: 0xffd633, em: 0xc47b00, rim: 0xfff099, ray: 0xfacc15 }  // 4 LEGENDARNY
]);

function createStarGeometry(THREE) {
  const shape = new THREE.Shape();
  const outerR = 0.96; const innerR = 0.48;
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / 5 + Math.PI / 2;
    const x = Math.cos(a) * r; const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.10, bevelSegments: 4
  });
  geo.center();
  return geo;
}

export async function createThreeDropStage(hostEl, opts = {}) {
  const vp = await createThreeViewport(hostEl, {
    quality: opts.quality || 'auto',
    fov: 36,
    cameraPos: [0, 0.12, 4.75],
    lookAt: [0, 0.04, 0],
    enableShadows: false,
    enableTurntable: false,
    alpha: true,
    mood: 'drop',
    onTap: () => opts.onTap?.()
  });
  if (!vp) return null;

  const { THREE, scene, lights } = vp;
  let tierIdx = clamp(opts.initialTierIdx, 0, 4, 0);
  let clicks = 0;
  let exploded = false;
  let pulse = 0;
  let spinBoost = 0;

  // 1. Obracające się promienie światła 3D (Brawl Stars Sunburst)
  const raysGroup = new THREE.Group();
  raysGroup.position.z = -1.1;
  const rayMat = new THREE.MeshBasicMaterial({ color: TIER_PALETTES[tierIdx].ray, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i += 1) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.28, 3.4, 3), rayMat);
    const holder = new THREE.Group();
    ray.position.y = 1.65; ray.rotation.z = Math.PI;
    holder.rotation.z = (Math.PI * 2 * i) / 8;
    holder.add(ray); raysGroup.add(holder);
  }
  scene.add(raysGroup);

  // 2. Wirujące pierścienie aury rzadkości
  const auraGroup = new THREE.Group();
  const ring1Mat = new THREE.MeshStandardMaterial({ color: TIER_PALETTES[tierIdx].main, emissive: TIER_PALETTES[tierIdx].em, emissiveIntensity: 0.85, roughness: 0.2 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.04, 10, 42), ring1Mat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.028, 8, 42), ring1Mat);
  ring2.rotation.x = Math.PI * 0.35;
  ring1.visible = false; ring2.visible = false;
  auraGroup.add(ring1, ring2);
  scene.add(auraGroup);

  // 3. Główna 3D Gwiazda Starr Drop
  const starRoot = new THREE.Group();
  scene.add(starRoot);

  const starGeo = createStarGeometry(THREE);
  const starMat = new THREE.MeshStandardMaterial({
    color: TIER_PALETTES[tierIdx].main, emissive: TIER_PALETTES[tierIdx].em,
    emissiveIntensity: 0.38, roughness: 0.26, metalness: 0.14
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.add(addToonOutline(THREE, starGeo, 1.07, 0x12162b));
  starRoot.add(starMesh);

  // Urocza buźka Starr Dropu na froncie
  const faceGroup = new THREE.Group();
  faceGroup.position.z = 0.29;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x14182b });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.19, 0.19].forEach((ex) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), eyeMat);
    e.scale.set(0.95, 1.15, 0.45); e.position.set(ex, 0.06, 0);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), glintMat);
    gl.position.set(ex - 0.025, 0.09, 0.035);
    faceGroup.add(e, gl);
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 8, 16, Math.PI), eyeMat);
  smile.rotation.z = Math.PI; smile.position.set(0, -0.09, 0.01);
  faceGroup.add(smile);
  starRoot.add(faceGroup);

  // Świecące pęknięcia (odkrywane na klik 1, 2 i 3)
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xfff8cf });
  const cracks = [
    [-0.24, 0.32, 0.55], [0.28, -0.18, -0.68], [0.04, 0.38, -0.18]
  ].map(([x, y, rz]) => {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.05), crackMat);
    cr.position.set(x, y, 0.29); cr.rotation.z = rz; cr.visible = false;
    starRoot.add(cr); return cr;
  });

  // 4. Klejnot Skarbu (wyłania się po 4. kliknięciu!)
  const gemGroup = new THREE.Group();
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0xffe04d, emissive: 0xd98a00, emissiveIntensity: 0.6, roughness: 0.14, metalness: 0.38
  });
  const gemCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), gemMat);
  gemCore.scale.set(0.95, 1.25, 0.95);
  gemCore.add(addToonOutline(THREE, gemCore.geometry, 1.07, 0x12162b));
  const gemHalo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 10, 36), ring1Mat);
  gemGroup.add(gemCore, gemHalo);
  gemGroup.visible = false;
  scene.add(gemGroup);

  // 5. Fala uderzeniowa + Eksplodujące kryształki 3D
  const shockMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const shockRing = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 8, 36), shockMat);
  scene.add(shockRing);
  let shockLife = 0;

  const shards = [];
  const shardGeo = new THREE.OctahedronGeometry(0.11, 0);

  const applyTierLook = (idx) => {
    const pal = TIER_PALETTES[idx] || TIER_PALETTES[0];
    starMat.color.setHex(pal.main); starMat.emissive.setHex(pal.em);
    ring1Mat.color.setHex(pal.main); ring1Mat.emissive.setHex(pal.em);
    rayMat.color.setHex(pal.ray);
    gemMat.color.setHex(pal.main); gemMat.emissive.setHex(pal.em);
    lights.rimLight.color.setHex(pal.rim);
    ring1.visible = idx >= 1;
    ring2.visible = idx >= 3;
  };
  applyTierLook(tierIdx);

  const spawnShards = (count, speedScale = 1, multiColor = false) => {
    const pal = TIER_PALETTES[tierIdx] || TIER_PALETTES[0];
    const cols = multiColor ? [pal.main, 0xffffff, 0xffe45e, 0x6ce8ff, 0xff7ac6] : [pal.main, 0xffffff, pal.rim];
    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.MeshStandardMaterial({
        color: cols[i % cols.length], emissive: cols[i % cols.length], emissiveIntensity: 0.45, roughness: 0.22
      });
      const m = new THREE.Mesh(shardGeo, mat);
      m.scale.setScalar(0.6 + Math.random() * 0.9);
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = (1.8 + Math.random() * 2.6) * speedScale;
      scene.add(m);
      shards.push({
        mesh: m, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd + 1.1, vz: (Math.random() - 0.5) * 2.8,
        life: 0.85 + Math.random() * 0.55, maxLife: 1.4
      });
    }
  };

  vp.addUpdateHook((dt, t) => {
    if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.8);
    if (spinBoost > 0) spinBoost = Math.max(0, spinBoost - dt * 11);

    raysGroup.rotation.z += dt * (0.45 + tierIdx * 0.14 + (exploded ? 0.55 : 0));
    auraGroup.rotation.z -= dt * 0.9;
    auraGroup.rotation.y += dt * 1.1;

    if (!exploded) {
      const bob = Math.sin(t * 3.4) * 0.08;
      const baseSc = 1 + clicks * 0.075;
      const sx = baseSc * (1 + pulse * 0.30);
      const sy = baseSc * (1 - pulse * 0.18 + (pulse < 0.45 ? pulse * 0.38 : 0));
      starRoot.position.y = bob;
      starRoot.scale.set(sx, sy, baseSc);
      starRoot.rotation.y += dt * (0.95 + clicks * 0.35 + spinBoost);
      starRoot.rotation.z = Math.sin(t * 2.5) * 0.08;
    } else {
      gemGroup.position.y = Math.sin(t * 3.6) * 0.09;
      gemCore.rotation.y += dt * 2.2;
      gemHalo.rotation.x += dt * 1.8; gemHalo.rotation.y -= dt * 1.4;
      const gSc = 1 + pulse * 0.25;
      gemGroup.scale.setScalar(gSc);
    }

    if (shockLife > 0) {
      shockLife = Math.max(0, shockLife - dt * 2.2);
      const p = 1 - shockLife;
      shockRing.scale.setScalar(1 + p * 3.2);
      shockMat.opacity = shockLife * 0.85;
    }

    for (let i = shards.length - 1; i >= 0; i -= 1) {
      const s = shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh); s.mesh.material.dispose(); shards.splice(i, 1); continue;
      }
      s.vy -= 4.2 * dt;
      s.mesh.position.x += s.vx * dt; s.mesh.position.y += s.vy * dt; s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 6; s.mesh.rotation.y += dt * 5;
      s.mesh.scale.setScalar(clamp(s.life / s.maxLife, 0.05, 1.4, 0.5));
    }
  });

  return {
    setStep(nextClicks, nextTierIdx, upgraded = false) {
      clicks = nextClicks;
      tierIdx = clamp(nextTierIdx, 0, 4, 0);
      applyTierLook(tierIdx);
      pulse = 1;
      spinBoost = upgraded ? 13.5 : 8.2;
      cracks.forEach((cr, i) => { cr.visible = i < clicks; });
      if (upgraded) {
        shockLife = 1;
        shockMat.color.setHex(TIER_PALETTES[tierIdx].rim);
        spawnShards(16, 1.05, false);
      } else {
        spawnShards(8, 0.75, false);
      }
    },
    explode(finalTierIdx) {
      exploded = true;
      tierIdx = clamp(finalTierIdx, 0, 4, 0);
      applyTierLook(tierIdx);
      starRoot.visible = false;
      gemGroup.visible = true;
      pulse = 1;
      shockLife = 1;
      shockMat.color.setHex(0xfff4b8);
      spawnShards(36, 1.35, true);
    },
    dispose() { vp.dispose(); }
  };
}
