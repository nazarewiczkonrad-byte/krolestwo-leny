/**
 * Królestwo Leny v9.0 — 3D Animacje Opieki, 4 Strefy Dotyku (Kichnięcie, Łaskotki, Uszka), Piłka & Sztuczki
 * Krok 2 | Współpracuje z core/three_pet.js i core/three_stage.js
 */

import { clamp } from './storage.js';
import { disposeObject3D } from './three_engine.js';

function makeEmojiSprite(THREE, emoji, scale = 0.34) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.font = '68px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 48, 52);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(scale, scale, 1); return sp;
}

function buildFood3D(THREE, foodId) {
  const g = new THREE.Group();
  const std = (col, r = 0.4, em = 0x000000) => new THREE.MeshStandardMaterial({ color: col, roughness: r, emissive: em, emissiveIntensity: em ? 0.4 : 0 });
  if (foodId === 'food_apple') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), std(0x66e060, 0.3));
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.09, 6), std(0x6e4226, 0.7)); st.position.y = 0.17;
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(0x36b84c, 0.4)); lf.scale.set(1.5, 0.4, 0.8); lf.position.set(0.06, 0.18, 0);
    g.add(b, st, lf);
  } else if (foodId === 'food_carrot') {
    const cn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 12), std(0xff842b, 0.45)); cn.rotation.z = Math.PI * 0.82;
    const tp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), std(0x45d162, 0.5)); tp.position.set(-0.14, 0.12, 0);
    g.add(cn, tp);
  } else if (foodId === 'food_donut') {
    const d = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.062, 10, 18), std(0xe0a054, 0.55));
    const gl = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.056, 10, 18), std(0xff74b1, 0.25)); gl.position.z = 0.018;
    g.add(d, gl);
  } else if (foodId === 'food_cupcake' || String(foodId).includes('cupcake')) {
    const isM = String(foodId).startsWith('magic_');
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.14, 12), std(isM ? 0xffd54f : 0xf2a766, 0.5));
    const cr = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), std(isM ? 0xc07dff : 0xff94c8, 0.35, isM ? 0x9b4dff : 0)); cr.position.y = 0.10;
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), std(0xff385c, 0.2)); ch.position.y = 0.22;
    g.add(cup, cr, ch);
  } else if (foodId === 'food_pizza') {
    const sl = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.28, 3), std(0xffcf54, 0.5)); sl.scale.set(1, 1, 0.24); sl.rotation.z = -0.35;
    const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 10), std(0xd93636, 0.4)); pep.rotation.x = Math.PI * 0.5; pep.position.set(0.02, -0.02, 0.02);
    g.add(sl, pep);
  } else if (foodId === 'food_icecream') {
    const cn = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.24, 12), std(0xe0a85c, 0.6)); cn.rotation.x = Math.PI; cn.position.y = -0.08;
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), std(0xfff0f8, 0.35)); sc.position.y = 0.08;
    g.add(cn, sc);
  } else if (foodId === 'food_water' || foodId === 'food_smoothie') {
    const col = foodId === 'food_water' ? 0x4fd2ff : 0x9e6bff;
    const dr = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), std(col, 0.18, col)); dr.scale.set(0.85, 1.25, 0.85); g.add(dr);
  } else if (foodId === 'food_soup') {
    const bw = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), std(0x52c2ff, 0.35));
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 14), std(0xffa938, 0.3)); sp.position.y = 0.01; g.add(bw, sp);
  } else g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), std(0xffdf4d, 0.2, 0xffae00)));
  return g;
}

export function createThreeFx(viewport, petRig) {
  const { THREE, scene, turntableGroup } = viewport;
  const fxRoot = new THREE.Group(); scene.add(fxRoot);

  const sharedSphere = new THREE.SphereGeometry(0.055, 8, 8);
  const sharedOcta = new THREE.OctahedronGeometry(0.075, 0);
  const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xe3f9ff, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.72 });
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x70d8ff, transparent: true, opacity: 0.85 });

  const juggleGroup = new THREE.Group(); const juggleStars = [];
  const jugMat = new THREE.MeshStandardMaterial({ color: 0xffe04d, emissive: 0xffae00, emissiveIntensity: 0.65, roughness: 0.2 });
  for (let i = 0; i < 3; i += 1) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), jugMat); juggleGroup.add(s); juggleStars.push(s); }
  juggleGroup.visible = false; turntableGroup.add(juggleGroup);

  const foamGroup = new THREE.Group(); petRig.motionGroup.add(foamGroup);
  const foamBubbles = []; const particles = []; const showerDrops = [];

  let activeFood = null; let activeTrick = null;
  let showerTimer = 0; let showerCallback = null;
  let bounceY = 0; let bounceVel = 0; let squashX = 1; let squashY = 1;
  let chewTimer = 0; let shakeNoTimer = 0; let pettingTimer = 0; let zzzTimer = 0;
  let sneezeTimer = 0; let earTimer = 0; let tickleTimer = 0;

  const spawnBurst = (pos, kind = 'star', count = 8) => {
    const colors = kind === 'heart' ? [0xff69a3, 0xff9ec7] : (kind === 'crumb' ? [0xffe08a, 0xf2a65a] : (kind === 'water' ? [0x54d4ff, 0xa8ecff] : [0xffe259, 0x70e8ff, 0xff82c4]));
    for (let i = 0; i < count; i += 1) {
      const isB = kind === 'bubble' || kind === 'water';
      const m = isB ? new THREE.Mesh(sharedSphere, bubbleMat)
        : new THREE.Mesh(kind === 'crumb' ? sharedSphere : sharedOcta, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], emissive: colors[i % colors.length], emissiveIntensity: 0.4, roughness: 0.3 }));
      m.position.copy(pos); m.scale.setScalar(kind === 'crumb' ? 0.55 : (0.75 + Math.random() * 0.65));
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.4;
      const spd = kind === 'bubble' ? (0.4 + Math.random() * 0.6) : (1.1 + Math.random() * 1.4);
      fxRoot.add(m);
      particles.push({ mesh: m, ownsMat: !isB, vx: Math.cos(ang) * spd, vy: (kind === 'bubble' ? 1.4 : 1.9) + Math.random() * 1.2, vz: Math.sin(ang) * spd, gravity: kind === 'bubble' ? -0.4 : (kind === 'crumb' ? 6.5 : 3.2), life: 0.85 + Math.random() * 0.45, maxLife: 1.3 });
    }
  };

  const spawnFloatingEmoji = (pos, emoji) => {
    const sp = makeEmojiSprite(THREE, emoji, 0.36); sp.position.copy(pos); fxRoot.add(sp);
    particles.push({ mesh: sp, ownsMat: true, isSprite: true, vx: (Math.random() - 0.5) * 0.35, vy: 1.05, vz: (Math.random() - 0.5) * 0.25, gravity: 0, life: 1.35, maxLife: 1.35 });
  };

  const triggerCelebration = (kind = 'pet', customEmoji = null) => {
    bounceVel = kind === 'levelup' ? 4.4 : (kind === 'clean' ? 3.5 : 2.5);
    squashX = 1.16; squashY = 0.86;
    spawnBurst(new THREE.Vector3(0, 1.35, 0.2), kind === 'clean' ? 'bubble' : 'star', kind === 'levelup' ? 14 : 8);
    if (customEmoji) spawnFloatingEmoji(new THREE.Vector3(0, 1.95, 0.2), customEmoji);
  };

  const triggerZoneReaction = (zone = 'head') => {
    if (zone === 'nose') {
      sneezeTimer = 0.72; squashX = 0.92; squashY = 1.10;
      spawnBurst(new THREE.Vector3(0, 1.32, 0.65), 'bubble', 8);
      spawnFloatingEmoji(new THREE.Vector3(0, 1.92, 0.35), '🤧');
    } else if (zone === 'ears') {
      earTimer = 0.85; bounceVel = 2.6;
      spawnBurst(new THREE.Vector3(0, 1.85, 0.1), 'star', 7);
      spawnFloatingEmoji(new THREE.Vector3(0, 2.08, 0.15), '✨');
    } else if (zone === 'belly') {
      tickleTimer = 0.88; bounceVel = 3.1; squashX = 1.18; squashY = 0.84;
      spawnBurst(new THREE.Vector3(0, 0.85, 0.45), 'heart', 7);
      spawnFloatingEmoji(new THREE.Vector3(0, 1.95, 0.2), '😆');
    } else {
      pettingTimer = 0.65; bounceVel = 2.0;
      spawnBurst(new THREE.Vector3(0, 1.65, 0.3), 'heart', 6);
      spawnFloatingEmoji(new THREE.Vector3(0, 2.0, 0.2), '💖');
    }
  };

  const triggerBallHeader = (streak = 1) => {
    bounceVel = streak >= 5 ? 3.8 : 2.6; squashX = 1.14; squashY = 0.88;
    spawnBurst(new THREE.Vector3(0.7, 1.1, 0.6), 'star', streak >= 5 ? 12 : 5);
    spawnFloatingEmoji(new THREE.Vector3(0.8, 1.55, 0.5), streak >= 5 ? '🔥' : '⚽');
  };

  const triggerTrick = (trickId) => {
    activeTrick = { id: trickId, life: 1.25, dur: 1.25 };
    if (trickId === 'wink_heart') { spawnBurst(new THREE.Vector3(0, 1.75, 0.4), 'heart', 8); spawnFloatingEmoji(new THREE.Vector3(0, 2.05, 0.35), '💖'); }
    else if (trickId === 'super_jump') { bounceVel = 5.2; spawnBurst(new THREE.Vector3(0, 0.3, 0), 'star', 12); }
  };

  const triggerFeed = (foodId, overfed = false) => {
    if (activeFood?.mesh) { fxRoot.remove(activeFood.mesh); disposeObject3D(activeFood.mesh); }
    const mesh = buildFood3D(THREE, foodId); mesh.position.set(0, 0.25, 2.2); fxRoot.add(mesh);
    activeFood = { mesh, mode: 'fly', timer: 0, bites: 3, overfed };
  };

  const addFoamBubble = () => {
    if (foamBubbles.length >= 24) return foamBubbles.length;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.08 + Math.random() * 0.075, 10, 8), bubbleMat);
    const a = Math.random() * Math.PI * 2;
    b.position.set(Math.cos(a) * (0.34 + Math.random() * 0.16), 0.35 + Math.random() * 0.95, Math.sin(a) * (0.34 + Math.random() * 0.16));
    foamGroup.add(b); foamBubbles.push(b); squashX = 1.07; squashY = 0.94; return foamBubbles.length;
  };

  const startShower = (onDone) => {
    showerTimer = 1.75; showerCallback = onDone || null;
    while (showerDrops.length < 18) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), dropMat);
      d.position.set((Math.random() - 0.5) * 1.15, 1.4 + Math.random() * 1.0, (Math.random() - 0.5) * 0.85);
      fxRoot.add(d); showerDrops.push(d);
    }
  };

  const update = (dt, t, pet, room) => {
    if (chewTimer > 0) chewTimer = Math.max(0, chewTimer - dt);
    if (shakeNoTimer > 0) shakeNoTimer = Math.max(0, shakeNoTimer - dt);
    if (pettingTimer > 0) pettingTimer = Math.max(0, pettingTimer - dt);
    if (sneezeTimer > 0) sneezeTimer = Math.max(0, sneezeTimer - dt);
    if (earTimer > 0) earTimer = Math.max(0, earTimer - dt);
    if (tickleTimer > 0) tickleTimer = Math.max(0, tickleTimer - dt);

    squashX += (1 - squashX) * Math.min(1, dt * 10); squashY += (1 - squashY) * Math.min(1, dt * 10);
    if (bounceY > 0 || bounceVel > 0) { bounceY += bounceVel * dt; bounceVel -= 12.5 * dt; if (bounceY < 0) { bounceY = 0; bounceVel = 0; squashX = 1.14; squashY = 0.88; } }

    let mouthOpen = false;
    if (activeFood) {
      const mouthPos = petRig.getMouthWorldPos();
      if (activeFood.mode === 'fly') {
        mouthOpen = true; activeFood.mesh.position.lerp(mouthPos, Math.min(1, dt * 10)); activeFood.mesh.rotation.y += dt * 5;
        if (activeFood.mesh.position.distanceTo(mouthPos) < 0.16) {
          activeFood.mode = 'bite'; activeFood.timer = 0.96; chewTimer = 0.96;
          squashX = activeFood.overfed ? 1.24 : 1.12; squashY = activeFood.overfed ? 0.82 : 0.90;
          spawnBurst(mouthPos, 'crumb', 7);
          if (activeFood.overfed) spawnFloatingEmoji(new THREE.Vector3(0, 2.0, 0.2), '🎈');
        }
      } else {
        activeFood.timer -= dt; activeFood.mesh.position.copy(mouthPos);
        const prevB = activeFood.bites; activeFood.bites = Math.max(0, Math.ceil(activeFood.timer / 0.32));
        activeFood.mesh.scale.setScalar(clamp(activeFood.bites / 3, 0.25, 1, 0.5));
        if (activeFood.bites < prevB) spawnBurst(mouthPos, 'crumb', 5);
        if (activeFood.timer <= 0) { fxRoot.remove(activeFood.mesh); disposeObject3D(activeFood.mesh); activeFood = null; }
      }
    }

    if (showerTimer > 0) {
      showerTimer -= dt;
      showerDrops.forEach((d) => { d.position.y -= 5.4 * dt; if (d.position.y < 0.05) { d.position.y = 2.25; d.position.x = (Math.random() - 0.5) * 1.15; } });
      if (foamBubbles.length > 0 && Math.random() < dt * 18) { const b = foamBubbles.pop(); foamGroup.remove(b); b.geometry.dispose(); spawnBurst(new THREE.Vector3(0, 1.0, 0.2), 'bubble', 2); }
      if (showerTimer <= 0) {
        showerDrops.forEach((d) => { fxRoot.remove(d); d.geometry.dispose(); }); showerDrops.length = 0;
        foamBubbles.forEach((b) => { foamGroup.remove(b); b.geometry.dispose(); }); foamBubbles.length = 0;
        triggerCelebration('clean', '✨'); showerCallback?.(); showerCallback = null;
      }
    }

    if (pet?.isSleeping && room === 'sleep') { zzzTimer -= dt; if (zzzTimer <= 0) { zzzTimer = 1.1; spawnFloatingEmoji(new THREE.Vector3(0.45, 1.75, 0.2), '💤'); } }

    const pose = {
      dx: 0, dy: bounceY, dz: 0, rotX: 0, rotY: 0, rotZ: 0, headPitch: 0, earWiggle: 0,
      squashX, squashY, chewTimer, mouthOpen,
      shakeNo: shakeNoTimer > 0 ? Math.sin(t * 32) * 0.45 : 0,
      happySquint: pettingTimer > 0 || showerTimer > 0.2 || tickleTimer > 0 || sneezeTimer > 0.35,
      winkRight: false, excited: tickleTimer > 0
    };

    if (sneezeTimer > 0) {
      const sp = 1 - sneezeTimer / 0.72;
      pose.headPitch = sp < 0.42 ? -sp * 0.85 : Math.sin((sp - 0.42) * 5.2) * 0.52;
      if (sp >= 0.42 && sp <= 0.65) pose.mouthOpen = true;
    }
    if (earTimer > 0) pose.earWiggle = Math.sin(t * 34) * 0.28 * (earTimer / 0.85);
    if (tickleTimer > 0) { pose.rotZ += Math.sin(t * 30) * 0.14; pose.squashX *= 1 + Math.sin(t * 28) * 0.08; }

    if (activeTrick) {
      activeTrick.life -= dt; const p = clamp(1 - activeTrick.life / activeTrick.dur, 0, 1, 0);
      if (activeTrick.id === 'spin') { pose.dy += Math.sin(p * Math.PI) * 0.62; pose.rotY = p * Math.PI * 2; pose.excited = true; }
      else if (activeTrick.id === 'flip') { pose.dy += Math.sin(p * Math.PI) * 0.92; pose.rotX = -p * Math.PI * 2; pose.excited = true; }
      else if (activeTrick.id === 'dance') { const sw = Math.sin(p * Math.PI * 4); pose.dx = sw * 0.34; pose.dy += Math.abs(sw) * 0.26; pose.rotZ = sw * 0.22; pose.excited = true; }
      else if (activeTrick.id === 'wink_heart') { pose.dy += Math.sin(p * Math.PI) * 0.22; pose.headRoll = 0.22 * Math.sin(p * Math.PI); pose.winkRight = true; }
      else if (activeTrick.id === 'juggle') {
        pose.dy += Math.abs(Math.sin(t * 7)) * 0.16; pose.excited = true; juggleGroup.visible = true;
        juggleStars.forEach((s, i) => { const a = t * 5.2 + (Math.PI * 2 * i) / 3; s.position.set(Math.cos(a) * 0.85, 1.45 + Math.sin(a) * 0.48, 0.35); s.rotation.y += dt * 4; });
      }
      if (activeTrick.life <= 0) { activeTrick = null; juggleGroup.visible = false; }
    } else juggleGroup.visible = false;

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i]; pt.life -= dt;
      if (pt.life <= 0) { fxRoot.remove(pt.mesh); if (pt.isSprite) { pt.mesh.material.map?.dispose(); pt.mesh.material.dispose(); } else if (pt.ownsMat) pt.mesh.material.dispose(); particles.splice(i, 1); continue; }
      pt.vy -= pt.gravity * dt; pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y += pt.vy * dt; pt.mesh.position.z += pt.vz * dt;
      if (!pt.isSprite) { pt.mesh.rotation.x += dt * 4; pt.mesh.rotation.y += dt * 3; } else pt.mesh.material.opacity = clamp(pt.life / pt.maxLife, 0, 1, 0);
    }
    return pose;
  };

  return {
    update, triggerCelebration, triggerZoneReaction, triggerBallHeader, triggerTrick, triggerFeed, addFoamBubble, startShower,
    triggerPurr() { pettingTimer = 0.45; spawnBurst(new THREE.Vector3(0, 1.65, 0.35), 'heart', 4); },
    triggerShakeNo() { shakeNoTimer = 0.72; spawnFloatingEmoji(new THREE.Vector3(0, 2.05, 0.3), '🙅'); },
    triggerBurstAt(pos, kind = 'star', emoji = null) { spawnBurst(pos, kind, 10); if (emoji) spawnFloatingEmoji(pos.clone().add(new THREE.Vector3(0, 0.35, 0)), emoji); },
    getFoamCount: () => foamBubbles.length
  };
}
