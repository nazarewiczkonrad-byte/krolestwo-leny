/**
 * Królestwo Leny v9.00 — Główny Kontroler 3D Lobby (4 Strefy Dotyku, Interaktywne Mebelki, Biedronka & Piłka)
 * Krok 10A | Łączy three_engine + three_stage + three_pet + three_wardrobe + three_fx + pet_mind + fallback 2D
 */

import { loadParentConfig, loadPetState, savePetState } from './storage.js';
import { createThreeViewport } from './three_engine.js';
import { createThreeStage } from './three_stage.js';
import { createThreePet } from './three_pet.js';
import { createThreeWardrobe } from './three_wardrobe.js';
import { createThreeFx } from './three_fx.js';
import { mountWorldScene } from './world.js';
import { createPetSpeechBubble, getGreetingBubble, getZoneReactionSpeech, getBallStreakSpeech } from './pet_mind.js';
import {
  hapticSneeze, hapticTickle, hapticBubble, hapticBounce,
  hapticCloset, hapticRecord, hapticChest, hapticTap
} from './haptics.js';
import { flyTokensToTarget } from './ui_juice.js';

function findHitRole(hits) {
  if (!Array.isArray(hits)) return null;
  for (let i = 0; i < hits.length; i += 1) {
    let cur = hits[i]?.object;
    while (cur) { if (cur.userData?.hitRole) return cur.userData.hitRole; cur = cur.parent; }
  }
  return null;
}

export function mountWorld3D(hostEl, opts = {}) {
  if (!hostEl) {
    return {
      startFoodDrag: () => {}, feedAnimated: () => {}, triggerCelebration: () => {}, triggerTrick: () => {},
      triggerSkinShowcase: () => {}, triggerPlantBloom: () => {}, triggerBoxOpen: () => {}, triggerShakeNo: () => {},
      startShower: () => {}, addSoapQuick: () => {}, setDrawerOpen: () => {}, say: () => {},
      captureSnapshotDataUrl: () => null, getFoamCount: () => 0, is3D: () => false, destroy: () => {}
    };
  }

  let destroyed = false; let using3D = false;
  let viewport = null; let stage = null; let petRig = null; let wardrobe = null; let fx = null; let fallbackCtrl = null;
  let drawerShift = false; let lastMood = ''; let lastSoapAt = 0; let lastPurrAt = 0;
  let lookX = 0; let lookY = 0;
  let ballStreak = 0; let lastBallAt = 0; let ballBonusesToday = 0;

  const speech = createPetSpeechBubble(hostEl.parentElement || hostEl);
  const greetTimer = window.setTimeout(() => { if (!destroyed) speech.say(getGreetingBubble(opts.getPetState?.()), 3200); }, 850);

  const updateCameraShift = () => {
    if (!viewport) return;
    const isSideDrawer = drawerShift && window.innerWidth > window.innerHeight && window.innerHeight <= 560;
    viewport.setTargetOffsetX(isSideDrawer ? 0.92 : 0);
  };

  const mountFallback2D = () => {
    if (destroyed || fallbackCtrl) return;
    using3D = false; hostEl.innerHTML = '';
    const cv = document.createElement('canvas'); cv.className = 'kl-tp-cv-inner';
    cv.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;';
    hostEl.appendChild(cv);
    fallbackCtrl = mountWorldScene(cv, { ...opts, getVisualMode: () => 'normal', getRawGlassesMode: () => 'normal' });
  };

  const onHostPointerMove = (e) => {
    if (!using3D) return;
    const r = hostEl.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return;
    lookX = (((e.clientX - r.left) / r.width) * 2 - 1) * 0.042;
    lookY = -(((e.clientY - r.top) / r.height) * 2 - 1) * 0.032;
  };
  hostEl.addEventListener('pointermove', onHostPointerMove);
  const onResize = () => updateCameraShift();
  window.addEventListener('resize', onResize);

  const handleBallMiniGame = () => {
    const now = performance.now();
    ballStreak = (now - lastBallAt <= 2200) ? ballStreak + 1 : 1;
    lastBallAt = now;
    stage?.kickBall();
    fx?.triggerBallHeader(ballStreak);

    const p = loadPetState();
    let isNewBest = false; let bonusGranted = false;
    if (ballStreak > (p.bestBallStreak || 0)) { p.bestBallStreak = ballStreak; isNewBest = true; }
    if ((ballStreak === 5 || ballStreak === 10) && ballBonusesToday < 3) {
      p.emeralds += 3; ballBonusesToday += 1; bonusGranted = true;
      hapticRecord();
      flyTokensToTarget({ toEl: document.getElementById('bs-emeralds'), icon: '💎', count: 5 });
    } else hapticBounce();
    if (isNewBest || bonusGranted) savePetState(p, false);
    speech.say(getBallStreakSpeech(ballStreak, isNewBest, bonusGranted), 2200);
    opts.onBallBounce?.(ballStreak);
  };

  const cfg = loadParentConfig();
  if (cfg.quality3d === '2d') {
    mountFallback2D();
  } else {
    (async () => {
      try {
        const vp = await createThreeViewport(hostEl, {
          quality: cfg.quality3d === 'high' ? 'high' : 'auto',
          fov: 31, cameraPos: [0, 1.44, 6.15], lookAt: [0, 0.96, 0],
          enableShadows: true, enableTurntable: true,
          onTap: ({ hits }) => {
            const role = findHitRole(hits); if (!role) return;
            if (role === 'star') {
              const pos = stage?.catchShootingStar();
              if (pos) {
                fx?.triggerBurstAt(pos, 'star', '💎');
                flyTokensToTarget({ toEl: document.getElementById('bs-emeralds'), icon: '💎', count: 5 });
                speech.say('🌠 Złapana gwiazda! +3 💎!', 2400); opts.onStarCatch?.();
              }
              return;
            }
            if (role === 'garden_bonus') {
              const pos = stage?.claimGardenBonus();
              if (pos) {
                fx?.triggerBurstAt(pos, 'star', '🐞');
                hapticChest();
                flyTokensToTarget({ toEl: document.getElementById('bs-emeralds'), icon: '💎', count: 6 });
                speech.say('🐞 Skarb w ogródku! +5 💎!', 2500);
                opts.onGardenBonus?.();
              }
              return;
            }
            if (role.startsWith('decor_')) {
              hapticTap();
              const msg = stage?.interactDecor(role);
              if (msg) speech.say(msg, 2200);
              if (role === 'decor_bear') fx?.triggerZoneReaction('head');
              if (role === 'decor_shelf') opts.onOpenCollection?.();
              return;
            }
            if (role === 'poop') { fx?.triggerCelebration('clean', '✨'); speech.say('Ale czyściutko! ✨', 2000); opts.onPoopTap?.(); return; }
            if (role === 'chest') { opts.onMysteryBoxTap?.(); return; }
            if (role === 'plant') { opts.onPlantTap?.(); return; }
            if (role === 'ball') { handleBallMiniGame(); return; }
            if (role === 'lamp') { opts.onLampToggle?.(); return; }
            if (role === 'shower') { api.startShower(); return; }
            if (role === 'sponge') { api.addSoapQuick(); return; }
            if (role.startsWith('pet')) {
              if ((opts.getRoom?.() || 'play') === 'bath') { api.addSoapQuick(); return; }
              const zone = role === 'pet_nose' ? 'nose' : (role === 'pet_ears' ? 'ears' : (role === 'pet_belly' ? 'belly' : 'head'));
              fx?.triggerZoneReaction(zone);
              if (zone === 'nose') hapticSneeze(); else if (zone === 'belly') hapticTickle();
              speech.say(getZoneReactionSpeech(zone), 2100);
              opts.onPetTap?.(zone);
            }
          },
          onDrag: ({ hits }) => {
            const role = findHitRole(hits); if (!role) return;
            const now = performance.now(); const room = opts.getRoom?.() || 'play';
            if (room === 'bath' && (role.startsWith('pet') || role === 'sponge') && now - lastSoapAt >= 120) {
              lastSoapAt = now; opts.onWakeByAction?.(); hapticBubble();
              opts.onSoapAdd?.(fx?.addFoamBubble() || 0); return;
            }
            if (role.startsWith('pet') && !opts.getPetState?.()?.isSleeping && now - lastPurrAt >= 360) {
              lastPurrAt = now; fx?.triggerPurr(); opts.onPetPurr?.();
            }
          }
        });

        if (destroyed) { vp?.dispose(); return; }
        if (!vp) { mountFallback2D(); return; }

        viewport = vp; stage = createThreeStage(vp); petRig = createThreePet(vp);
        wardrobe = createThreeWardrobe(vp, petRig); fx = createThreeFx(vp, petRig);
        using3D = true; updateCameraShift();

        vp.addUpdateHook((dt, t) => {
          const pet = opts.getPetState?.(); const room = opts.getRoom?.() || 'play';
          const mood = room === 'sleep' ? (pet?.isSleeping ? 'sleep' : 'play') : (room === 'kitchen' || room === 'bath' ? room : 'play');
          if (mood !== lastMood) { lastMood = mood; vp.setLightMood(mood); }
          stage.syncState(pet, room); petRig.syncState(pet); wardrobe.syncState(pet, room);
          const pose = fx.update(dt, t, pet, room); pose.lookX = lookX; pose.lookY = lookY;
          stage.update(dt, t, room); petRig.update(dt, t, pose); wardrobe.update(dt, t, Boolean(pet?.isSleeping));
        });
      } catch { if (!destroyed) mountFallback2D(); }
    })();
  }

  const api = {
    startFoodDrag(foodId, ico, cx, cy) {
      if (fallbackCtrl) { fallbackCtrl.startFoodDrag(foodId, ico, cx, cy); return; }
      const res = opts.onFoodDropped?.(foodId); if (res?.ok) fx?.triggerFeed(foodId, Boolean(res.overfed));
    },
    feedAnimated(foodId, ico, isFull = false, overfed = false) {
      if (fallbackCtrl) { fallbackCtrl.feedAnimated(foodId, ico, isFull, overfed); return; }
      fx?.triggerFeed(foodId, overfed); speech.say(overfed ? 'Pychotka, jaki pełny brzuszek! 🎈' : 'Mniam, pyszne! 😋', 2000);
    },
    triggerCelebration(kind = 'pet', customIco = null) { fallbackCtrl ? fallbackCtrl.triggerCelebration(kind, customIco) : fx?.triggerCelebration(kind, customIco); },
    triggerTrick(trickId) { fallbackCtrl ? fallbackCtrl.triggerTrick(trickId) : fx?.triggerTrick(trickId); },
    triggerSkinShowcase() {
      hapticCloset();
      if (fallbackCtrl) { fallbackCtrl.triggerCelebration('levelup', '✨'); return; }
      wardrobe?.triggerSkinShowcase(); fx?.triggerCelebration('levelup', '✨');
    },
    triggerPlantBloom() {
      if (fallbackCtrl) { fallbackCtrl.triggerPlantBloom(); return; }
      const pos = stage?.getGardenWorldPos(); if (pos) fx?.triggerBurstAt(pos, 'star', '🌸');
      speech.say('🌸 Kwiatek zakwitł! +25 💎!', 2600);
    },
    triggerBoxOpen(rewardIco = '🧁') {
      if (fallbackCtrl) { fallbackCtrl.triggerBoxOpen(rewardIco); return; }
      const pos = stage?.getChestWorldPos(); if (pos) fx?.triggerBurstAt(pos, 'star', rewardIco);
      fx?.triggerCelebration('levelup'); speech.say('🎁 Skrzynia otwarta!', 2400);
    },
    triggerShakeNo() { fallbackCtrl ? fallbackCtrl.triggerShakeNo() : fx?.triggerShakeNo(); },
    startShower() {
      if (fallbackCtrl) { fallbackCtrl.startShower(); return; }
      opts.onWakeByAction?.();
      fx?.startShower(() => { stage?.showBathRainbow(); speech.say('Błyszczę jak gwiazdka! ✨', 2400); opts.onBathClean?.(); });
    },
    addSoapQuick() { if (fallbackCtrl) return; opts.onWakeByAction?.(); hapticBubble(); for (let i = 0; i < 4; i += 1) fx?.addFoamBubble(); opts.onSoapAdd?.(fx?.getFoamCount() || 0); },
    setDrawerOpen(isOpen) { drawerShift = Boolean(isOpen); updateCameraShift(); },
    say(text, ms) { speech.say(text, ms); },
    captureSnapshotDataUrl() {
      if (viewport) { try { viewport.renderer.render(viewport.scene, viewport.camera); return viewport.canvas.toDataURL('image/png'); } catch { return null; } }
      const cv = hostEl.querySelector('canvas');
      try { return cv ? cv.toDataURL('image/png') : null; } catch { return null; }
    },
    getFoamCount: () => (fallbackCtrl ? fallbackCtrl.getFoamCount() : (fx?.getFoamCount() || 0)),
    is3D: () => using3D,
    destroy() {
      destroyed = true; window.clearTimeout(greetTimer); speech.destroy();
      hostEl.removeEventListener('pointermove', onHostPointerMove); window.removeEventListener('resize', onResize);
      if (viewport) { viewport.dispose(); viewport = null; }
      if (fallbackCtrl) { fallbackCtrl.destroy(); fallbackCtrl = null; }
      hostEl.innerHTML = '';
    }
  };
  return api;
}
