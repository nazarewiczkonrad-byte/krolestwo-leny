/**
 * Królestwo Leny — Fundament Silnika 3D WebGL w stylu Brawl Stars (v8.0)
 * Krok 1 | Offline lib/three.module.min.js + światła studyjne + Rim Light + obrót 360° + pauza pod 33 gry
 */

import { clamp } from './storage_base.js';

let cachedThree = null;
let loadPromise = null;
const activeViewports = new Set();

const LIGHT_MOODS = Object.freeze({
  play:    { hemiSky: 0xfff7e8, hemiGnd: 0x5c4799, hemiInt: 1.05, keyCol: 0xfff6e5, keyInt: 1.55, fillCol: 0x99d6ff, fillInt: 0.65, rimCol: 0x5ce8ff, rimInt: 1.55, exp: 1.12 },
  kitchen: { hemiSky: 0xfff3d1, hemiGnd: 0x9e6346, hemiInt: 1.10, keyCol: 0xffe9c2, keyInt: 1.60, fillCol: 0xffc699, fillInt: 0.68, rimCol: 0xffd24c, rimInt: 1.45, exp: 1.14 },
  bath:    { hemiSky: 0xe0fbff, hemiGnd: 0x2b74a8, hemiInt: 1.08, keyCol: 0xf2fcff, keyInt: 1.50, fillCol: 0x8ef5ff, fillInt: 0.72, rimCol: 0x4dffea, rimInt: 1.65, exp: 1.12 },
  sleep:   { hemiSky: 0x485ca8, hemiGnd: 0x161436, hemiInt: 0.78, keyCol: 0x9cb8ff, keyInt: 0.88, fillCol: 0xffc573, fillInt: 0.58, rimCol: 0x9b6dff, rimInt: 1.45, exp: 1.00 },
  drop:    { hemiSky: 0xfff4cf, hemiGnd: 0x3b1f6e, hemiInt: 1.05, keyCol: 0xffffff, keyInt: 1.80, fillCol: 0x80d8ff, fillInt: 0.75, rimCol: 0xffdf4d, rimInt: 2.10, exp: 1.18 }
});

export function isWebGLAvailable() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { powerPreference: 'default' }) || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export async function loadThree() {
  if (cachedThree) return cachedThree;
  if (!isWebGLAvailable()) return null;
  if (!loadPromise) {
    loadPromise = import('../lib/three.module.min.js')
      .then((mod) => { cachedThree = mod?.WebGLRenderer ? mod : (mod?.default || null); return cachedThree; })
      .catch(() => null);
  }
  return loadPromise;
}

export function pauseAllThreeViewports() {
  activeViewports.forEach((vp) => { try { vp.pause(); } catch { /* ignore */ } });
}

export function resumeAllThreeViewports() {
  activeViewports.forEach((vp) => { try { vp.resume(); } catch { /* ignore */ } });
}

export function addToonOutline(THREE, geometry, scale = 1.055, color = 0x181c30) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, depthWrite: true });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.scale.setScalar(scale);
  mesh.renderOrder = -1;
  mesh.userData.isOutline = true;
  return mesh;
}

export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    try {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m?.map) m.map.dispose();
          m?.dispose?.();
        });
      }
    } catch { /* bezpieczne sprzątanie */ }
  });
}

export async function createThreeViewport(container, options = {}) {
  const THREE = await loadThree();
  if (!THREE || !container) return null;

  const quality = options.quality === 'high' ? 'high' : 'auto';
  const alpha = Boolean(options.alpha);
  const enableShadows = options.enableShadows !== false;
  const enableTurntable = options.enableTurntable !== false;
  const baseCamPos = options.cameraPos || [0, 1.68, 5.55];
  const baseLookAt = options.lookAt || [0, 0.92, 0];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true, alpha, powerPreference: 'high-performance', preserveDrawingBuffer: false
    });
  } catch {
    return null;
  }

  const maxDpr = quality === 'high' ? 2 : ((navigator.hardwareConcurrency || 4) <= 4 ? 1.5 : 1.85);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  if (enableShadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const canvas = renderer.domElement;
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;';
  container.innerHTML = '';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(options.fov || 34, 16 / 9, 0.1, 80);
  camera.position.set(baseCamPos[0], baseCamPos[1], baseCamPos[2]);
  camera.lookAt(baseLookAt[0], baseLookAt[1], baseLookAt[2]);

  // 3-punktowe oświetlenie studyjne w stylu Brawl Stars + Rim Light
  const hemiLight = new THREE.HemisphereLight(0xfff7e8, 0x5c4799, 1.05);
  const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.55);
  keyLight.position.set(3.2, 5.8, 4.2);
  if (enableShadows) {
    keyLight.castShadow = true;
    const sz = quality === 'high' ? 1024 : 512;
    keyLight.shadow.mapSize.set(sz, sz);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.8; keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 3.0; keyLight.shadow.camera.bottom = -2.2;
    keyLight.shadow.bias = -0.0008;
  }
  const fillLight = new THREE.DirectionalLight(0x99d6ff, 0.65);
  fillLight.position.set(-4.0, 2.2, 2.8);
  const rimLight = new THREE.DirectionalLight(0x5ce8ff, 1.55);
  rimLight.position.set(-1.6, 3.6, -4.6);
  scene.add(hemiLight, keyLight, fillLight, rimLight);

  const turntableGroup = new THREE.Group();
  scene.add(turntableGroup);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const updateHooks = new Set();

  let rotY = 0; let rotVelY = 0; let rotX = 0;
  let camOffsetX = 0; let targetOffsetX = 0;
  let dragging = false; let dragMoved = 0; let activePointerId = null;
  let lastX = 0; let lastY = 0;
  let rafId = 0; let lastTime = 0; let elapsed = 0;
  let manualPaused = false; let contextLost = false; let disposed = false;

  const setLightMood = (moodName = 'play') => {
    const m = LIGHT_MOODS[moodName] || LIGHT_MOODS.play;
    hemiLight.color.setHex(m.hemiSky); hemiLight.groundColor.setHex(m.hemiGnd); hemiLight.intensity = m.hemiInt;
    keyLight.color.setHex(m.keyCol); keyLight.intensity = m.keyInt;
    fillLight.color.setHex(m.fillCol); fillLight.intensity = m.fillInt;
    rimLight.color.setHex(m.rimCol); rimLight.intensity = m.rimInt;
    renderer.toneMappingExposure = m.exp;
  };
  setLightMood(options.mood || 'play');

  const resize = () => {
    if (disposed) return;
    const w = Math.max(2, Math.floor(container.clientWidth || 0));
    const h = Math.max(2, Math.floor(container.clientHeight || 0));
    if (w < 4 || h < 4) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();

  const pickHits = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return [];
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObjects(scene.children, true).filter((h) => !h.object?.userData?.isOutline);
  };

  const onPointerDown = (e) => {
    if (disposed || manualPaused) return;
    dragging = true; dragMoved = 0; activePointerId = e.pointerId;
    lastX = e.clientX; lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const onPointerMove = (e) => {
    if (!dragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastX; const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    dragMoved += Math.hypot(dx, dy);
    if (enableTurntable) {
      rotY += dx * 0.0115;
      rotVelY = clamp(dx * 0.22, -14, 14, 0);
      rotX = clamp(rotX + dy * 0.0032, -0.14, 0.20, 0);
    }
    if (typeof options.onDrag === 'function' && dragMoved > 6) {
      options.onDrag({ dx, dy, clientX: e.clientX, clientY: e.clientY, hits: pickHits(e.clientX, e.clientY) });
    }
  };

  const onPointerUp = (e) => {
    if (!dragging || e.pointerId !== activePointerId) return;
    dragging = false; activePointerId = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (dragMoved < 11 && typeof options.onTap === 'function') {
      options.onTap({ clientX: e.clientX, clientY: e.clientY, hits: pickHits(e.clientX, e.clientY) });
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  const onContextLost = (e) => { e.preventDefault(); contextLost = true; stopLoop(); options.onContextLost?.(); };
  const onContextRestored = () => { contextLost = false; if (!manualPaused && !document.hidden) startLoop(); };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(container);
  window.addEventListener('resize', resize);

  const onVisChange = () => { if (document.hidden) stopLoop(); else if (!manualPaused && !contextLost) startLoop(); };
  document.addEventListener('visibilitychange', onVisChange);

  const tick = (now) => {
    if (disposed || manualPaused || contextLost || document.hidden) { rafId = 0; return; }
    rafId = requestAnimationFrame(tick);
    const dt = lastTime ? Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
    lastTime = now; elapsed += dt;

    if (enableTurntable && !dragging) {
      rotY += rotVelY * dt;
      rotVelY *= Math.exp(-5.4 * dt);
      if (Math.abs(rotVelY) < 0.002) rotVelY = 0;
      rotX *= Math.exp(-4.5 * dt);
    }
    turntableGroup.rotation.y = rotY;
    turntableGroup.rotation.x = rotX;

    camOffsetX += (targetOffsetX - camOffsetX) * Math.min(1, dt * 8);
    camera.position.set(baseCamPos[0] + camOffsetX, baseCamPos[1], baseCamPos[2]);
    camera.lookAt(baseLookAt[0] + camOffsetX, baseLookAt[1], baseLookAt[2]);

    updateHooks.forEach((fn) => { try { fn(dt, elapsed); } catch { /* izolacja błędu */ } });
    renderer.render(scene, camera);
  };

  const startLoop = () => {
    if (disposed || rafId || manualPaused || contextLost || document.hidden) return;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  };
  const stopLoop = () => { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } };

  const api = {
    THREE, scene, camera, renderer, canvas, turntableGroup,
    lights: { hemiLight, keyLight, fillLight, rimLight },
    addUpdateHook(fn) { if (typeof fn === 'function') updateHooks.add(fn); return () => updateHooks.delete(fn); },
    setLightMood,
    setTargetOffsetX(val) { targetOffsetX = clamp(val, -2.2, 2.2, 0); },
    spinShowcase(speed = 9.2) { rotVelY = speed; },
    resetRotation() { rotY = 0; rotVelY = 0; rotX = 0; },
    resize,
    pause() { manualPaused = true; stopLoop(); },
    resume() { manualPaused = false; resize(); if (!contextLost && !document.hidden) startLoop(); },
    isPaused() { return manualPaused; },
    dispose() {
      if (disposed) return;
      disposed = true; stopLoop(); activeViewports.delete(api);
      ro?.disconnect(); window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      updateHooks.clear();
      disposeObject3D(scene);
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    }
  };

  activeViewports.add(api);
  startLoop();
  return api;
}
