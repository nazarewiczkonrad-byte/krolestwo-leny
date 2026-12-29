/**
 * Królestwo Leny v8.1 — Silnik 3D WebGL w stylu Brawl Stars (Cel-Shading + Mgła Głębi + Bohaterski Kadr)
 * Overhaul Krok A | Offline lib/three.module.min.js + ciepłe światła studyjne + obrót 360° + pauza pod 33 gry
 */

import { clamp } from './storage_base.js';

let cachedThree = null;
let loadPromise = null;
let sharedToonMap = null;
const activeViewports = new Set();

const LIGHT_MOODS = Object.freeze({
  play:    { hemiSky: 0xfff8f0, hemiGnd: 0x7a56c2, hemiInt: 1.32, keyCol: 0xfff4de, keyInt: 1.48, fillCol: 0xa6dcff, fillInt: 0.78, rimCol: 0x6ef0ff, rimInt: 1.95, fogCol: 0x26296b, fogDens: 0.042, exp: 1.15 },
  kitchen: { hemiSky: 0xfff6e0, hemiGnd: 0xc26e5a, hemiInt: 1.35, keyCol: 0xffebd1, keyInt: 1.52, fillCol: 0xffc79e, fillInt: 0.80, rimCol: 0xffdf59, rimInt: 1.85, fogCol: 0x5c2e6b, fogDens: 0.040, exp: 1.16 },
  bath:    { hemiSky: 0xebfdff, hemiGnd: 0x2d87b8, hemiInt: 1.32, keyCol: 0xf7fdff, keyInt: 1.45, fillCol: 0x9ef8ff, fillInt: 0.82, rimCol: 0x59ffec, rimInt: 1.95, fogCol: 0x135985, fogDens: 0.042, exp: 1.14 },
  sleep:   { hemiSky: 0x7d8fe0, hemiGnd: 0x261f5e, hemiInt: 0.96, keyCol: 0xbacfff, keyInt: 1.05, fillCol: 0xffcc85, fillInt: 0.65, rimCol: 0xb580ff, rimInt: 1.75, fogCol: 0x141740, fogDens: 0.048, exp: 1.06 },
  drop:    { hemiSky: 0xfff6d6, hemiGnd: 0x4b2482, hemiInt: 1.25, keyCol: 0xffffff, keyInt: 1.75, fillCol: 0x8ae0ff, fillInt: 0.85, rimCol: 0xffe454, rimInt: 2.25, fogCol: 0x1c2159, fogDens: 0.0,   exp: 1.18 }
});

export function isWebGLAvailable() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { powerPreference: 'default' }) || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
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

/**
 * 4-stopniowa ciepła mapa cel-shadingu (Brawl Stars / Supercell look — ZERO brudnych szarych cieni!)
 */
export function getToonGradientMap(THREE) {
  if (sharedToonMap) return sharedToonMap;
  const data = new Uint8Array([
    158, 158, 158, 255,
    208, 208, 208, 255,
    244, 244, 244, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonMap = tex;
  return tex;
}

export function addToonOutline(THREE, geometry, scale = 1.045, color = 0x18132e) {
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
          if (m?.map && m.map !== sharedToonMap) m.map.dispose();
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
  const baseCamPos = options.cameraPos || [0, 1.44, 6.15];
  const baseLookAt = options.lookAt || [0, 0.96, 0];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true, alpha, powerPreference: 'high-performance', preserveDrawingBuffer: false
    });
  } catch { return null; }

  const maxDpr = quality === 'high' ? 2 : ((navigator.hardwareConcurrency || 4) <= 4 ? 1.5 : 1.85);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  if (enableShadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const canvas = renderer.domElement;
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;';
  container.innerHTML = '';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(options.fov || 31, 16 / 9, 0.1, 90);
  camera.position.set(baseCamPos[0], baseCamPos[1], baseCamPos[2]);
  camera.lookAt(baseLookAt[0], baseLookAt[1], baseLookAt[2]);

  // 3-punktowe ciepłe oświetlenie studyjne Brawl Stars + mocny Rim Light od portalu
  const hemiLight = new THREE.HemisphereLight(0xfff8f0, 0x7a56c2, 1.32);
  const keyLight = new THREE.DirectionalLight(0xfff4de, 1.48);
  keyLight.position.set(3.0, 5.6, 4.6);
  if (enableShadows) {
    keyLight.castShadow = true;
    const sz = quality === 'high' ? 1024 : 512;
    keyLight.shadow.mapSize.set(sz, sz);
    keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.8; keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 3.0; keyLight.shadow.camera.bottom = -2.0;
    keyLight.shadow.bias = -0.0008;
  }
  const fillLight = new THREE.DirectionalLight(0xa6dcff, 0.78);
  fillLight.position.set(-4.2, 2.4, 3.2);
  const rimLight = new THREE.DirectionalLight(0x6ef0ff, 1.95);
  rimLight.position.set(0.0, 3.4, -4.8);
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
    if (!alpha && m.fogDens > 0) scene.fog = new THREE.FogExp2(m.fogCol, m.fogDens);
    else scene.fog = null;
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
      rotX = clamp(rotX + dy * 0.0028, -0.10, 0.16, 0);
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
    lastTime = 0; rafId = requestAnimationFrame(tick);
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
