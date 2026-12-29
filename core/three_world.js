/**
 * Królestwo Leny — Główny Kontroler 3D Lobby + Cichy Fallback 2D (v8.0)
 * Krok 6 | Łączy three_engine + three_stage + three_pet + three_wardrobe + three_fx
 */

import { loadParentConfig } from './storage.js';
import { createThreeViewport } from './three_engine.js';
import { createThreeStage } from './three_stage.js';
import { createThreePet } from './three_pet.js';
import { createThreeWardrobe } from './three_wardrobe.js';
import { createThreeFx } from './three_fx.js';
import { mountWorldScene } from './world.js';

function findHitRole(hits) {
  if (!Array.isArray(hits)) return null;
  for (let i = 0; i < hits.length; i += 1) {
    let cur = hits[i]?.object;
    while (cur) {
      if (cur.userData?.hitRole) return cur.userData.hitRole;
      cur = cur.parent;
    }
  }
  return null;
}

export function mountWorld3D(hostEl, opts = {}) {
  if (!hostEl) {
    return {
      startFoodDrag: () => {}, feedAnimated: () => {}, triggerCelebration: () => {},
      triggerTrick: () => {}, triggerSkinShowcase: () => {}, triggerPlantBloom: () => {},
      triggerBoxOpen: () => {}, triggerShakeNo: () => {}, startShower: () => {},
      addSoapQuick: () => {}, setDrawerOpen: () => {}, getFoamCount: () => 0,
      is3D: () => false, destroy: () => {}
    };
  }

  let destroyed = false;
  let using3D = false;
  let viewport = null;
  let stage = null;
  let petRig = null;
  let wardrobe = null;
  let fx = null;
  let fallbackCtrl = null;
  let drawerShift = false;
  let lastMood = '';
  let lastSoapAt = 0;
  let lastPurrAt = 0;
  let lookX = 0;
  let lookY = 0;

  const updateCameraShift = () => {
    if (!viewport) return;
    const isSideDrawer = drawerShift && window.innerWidth > window.innerHeight && window.innerHeight <= 560;
    viewport.setTargetOffsetX(isSideDrawer ? 0.92 : 0);
  };

  const mountFallback2D = () => {
    if (destroyed || fallbackCtrl) return;
    using3D = false;
    hostEl.innerHTML = '';
    const cv = document.createElement('canvas');
    cv.className = 'kl-tp-cv-inner';
    cv.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;';
    hostEl.appendChild(cv);
    fallbackCtrl = mountWorldScene(cv, {
      ...opts,
      getVisualMode: () => 'normal',
      getRawGlassesMode: () => 'normal'
    });
  };

  const onHostPointerMove = (e) => {
    if (!using3D) return;
    const r = hostEl.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    lookX = (((e.clientX - r.left) / r.width) * 2 - 1) * 0.042;
    lookY = -(((e.clientY - r.top) / r.height) * 2 - 1) * 0.032;
  };
  hostEl.addEventListener('pointermove', onHostPointerMove);

  const onResize = () => updateCameraShift();
  window.addEventListener('resize', onResize);

  const cfg = loadParentConfig();
  if (cfg.quality3d === '2d') {
    mountFallback2D();
  } else {
    (async () => {
      try {
        const vp = await createThreeViewport(hostEl, {
          quality: cfg.quality3d === 'high' ? 'high' : 'auto',
          fov: 34,
          cameraPos: [0, 1.65, 5.45],
          lookAt: [0, 0.92, 0],
          enableShadows: true,
          enableTurntable: true,
          onTap: ({ hits }) => {
            const role = findHitRole(hits);
            if (!role) return;
            if (role === 'star') {
              const pos = stage?.catchShootingStar();
              if (pos) { fx?.triggerBurstAt(pos, 'star', '💎'); opts.onStarCatch?.(); }
              return;
            }
            if (role === 'poop') { fx?.triggerCelebration('clean', '✨'); opts.onPoopTap?.(); return; }
            if (role === 'chest') { opts.onMysteryBoxTap?.(); return; }
            if (role === 'plant') { opts.onPlantTap?.(); return; }
            if (role === 'ball') {
              stage?.kickBall(); fx?.triggerCelebration('pet', '⚽'); opts.onBallBounce?.(); return;
            }
            if (role === 'lamp') { opts.onLampToggle?.(); return; }
            if (role === 'shower') { api.startShower(); return; }
            if (role === 'sponge') { api.addSoapQuick(); return; }
            if (role === 'pet') {
              if ((opts.getRoom?.() || 'play') === 'bath') { api.addSoapQuick(); return; }
              fx?.triggerCelebration('pet', '💛'); opts.onPetTap?.();
            }
          },
          onDrag: ({ hits }) => {
            const role = findHitRole(hits);
            if (!role) return;
            const now = performance.now();
            const room = opts.getRoom?.() || 'play';
            if (room === 'bath' && (role === 'pet' || role === 'sponge') && now - lastSoapAt >= 120) {
              lastSoapAt = now;
              opts.onWakeByAction?.();
              const cnt = fx?.addFoamBubble() || 0;
              opts.onSoapAdd?.(cnt);
              return;
            }
            if (role === 'pet' && !opts.getPetState?.()?.isSleeping && now - lastPurrAt >= 360) {
              lastPurrAt = now;
              fx?.triggerPurr();
              opts.onPetPurr?.();
            }
          },
          onContextLost: () => { /* WebGL context lost handled by viewport */ }
        });

        if (destroyed) { vp?.dispose(); return; }
        if (!vp) { mountFallback2D(); return; }

        viewport = vp;
        stage = createThreeStage(vp);
        petRig = createThreePet(vp);
        wardrobe = createThreeWardrobe(vp, petRig);
        fx = createThreeFx(vp, petRig);
        using3D = true;
        updateCameraShift();

        vp.addUpdateHook((dt, t) => {
          const pet = opts.getPetState?.();
          const room = opts.getRoom?.() || 'play';
          const mood = room === 'sleep' ? (pet?.isSleeping ? 'sleep' : 'play') : (room === 'kitchen' || room === 'bath' ? room : 'play');
          if (mood !== lastMood) { lastMood = mood; vp.setLightMood(mood); }

          stage.syncState(pet, room);
          petRig.syncState(pet);
          wardrobe.syncState(pet, room);

          const pose = fx.update(dt, t, pet, room);
          pose.lookX = lookX;
          pose.lookY = lookY;

          stage.update(dt, t, room);
          petRig.update(dt, t, pose);
          wardrobe.update(dt, t, Boolean(pet?.isSleeping));
        });
      } catch {
        if (!destroyed) mountFallback2D();
      }
    })();
  }

  const api = {
    startFoodDrag(foodId, ico, clientX, clientY) {
      if (fallbackCtrl) { fallbackCtrl.startFoodDrag(foodId, ico, clientX, clientY); return; }
      const res = opts.onFoodDropped?.(foodId);
      if (res?.ok) fx?.triggerFeed(foodId, Boolean(res.overfed));
    },
    feedAnimated(foodId, ico, isFull = false, overfed = false) {
      if (fallbackCtrl) { fallbackCtrl.feedAnimated(foodId, ico, isFull, overfed); return; }
      fx?.triggerFeed(foodId, overfed);
    },
    triggerCelebration(kind = 'pet', customIco = null) {
      if (fallbackCtrl) { fallbackCtrl.triggerCelebration(kind, customIco); return; }
      fx?.triggerCelebration(kind, customIco);
    },
    triggerTrick(trickId) {
      if (fallbackCtrl) { fallbackCtrl.triggerTrick(trickId); return; }
      fx?.triggerTrick(trickId);
    },
    triggerSkinShowcase() {
      if (fallbackCtrl) { fallbackCtrl.triggerCelebration('levelup', '✨'); return; }
      wardrobe?.triggerSkinShowcase();
      fx?.triggerCelebration('levelup', '✨');
    },
    triggerPlantBloom() {
      if (fallbackCtrl) { fallbackCtrl.triggerPlantBloom(); return; }
      const pos = stage?.getGardenWorldPos();
      if (pos) fx?.triggerBurstAt(pos, 'star', '🌸');
    },
    triggerBoxOpen(rewardIco = '🧁') {
      if (fallbackCtrl) { fallbackCtrl.triggerBoxOpen(rewardIco); return; }
      const pos = stage?.getChestWorldPos();
      if (pos) fx?.triggerBurstAt(pos, 'star', rewardIco);
      fx?.triggerCelebration('levelup');
    },
    triggerShakeNo() {
      if (fallbackCtrl) { fallbackCtrl.triggerShakeNo(); return; }
      fx?.triggerShakeNo();
    },
    startShower() {
      if (fallbackCtrl) { fallbackCtrl.startShower(); return; }
      opts.onWakeByAction?.();
      fx?.startShower(() => {
        stage?.showBathRainbow();
        opts.onBathClean?.();
      });
    },
    addSoapQuick() {
      if (fallbackCtrl) return;
      opts.onWakeByAction?.();
      for (let i = 0; i < 4; i += 1) fx?.addFoamBubble();
      opts.onSoapAdd?.(fx?.getFoamCount() || 0);
    },
    setDrawerOpen(isOpen) {
      drawerShift = Boolean(isOpen);
      updateCameraShift();
    },
    getFoamCount: () => (fallbackCtrl ? fallbackCtrl.getFoamCount() : (fx?.getFoamCount() || 0)),
    is3D: () => using3D,
    destroy() {
      destroyed = true;
      hostEl.removeEventListener('pointermove', onHostPointerMove);
      window.removeEventListener('resize', onResize);
      if (viewport) { viewport.dispose(); viewport = null; }
      if (fallbackCtrl) { fallbackCtrl.destroy(); fallbackCtrl = null; }
      hostEl.innerHTML = '';
    }
  };

  return api;
}
