/**
 * Królestwo Leny v9.0 — Mikro-Tutoriale Gestów (Show, Don't Tell) & Pływający Joystick Mobilny
 * Krok 8 | Neutralna szarość (ZERO crosstalku R/G!) | Wyłączony joystick w 9 grach badawczych PL
 */

import { clamp, loadParentConfig, loadUiState, saveUiState } from './storage.js';

export const JOYSTICK_GAME_IDS = Object.freeze(new Set([
  'snake', 'racer', 'starflight', 'maze', 'hockey', 'tetris', 'jumper'
]));

const SWIPE_LR_GAMES = Object.freeze(new Set([
  'catcher', 'breaker', 'juggling', 'fishing', 'bridge'
]));

export function getGestureKind(gameId) {
  if (JOYSTICK_GAME_IDS.has(gameId)) return 'joystick';
  if (SWIPE_LR_GAMES.has(gameId)) return 'swipe_lr';
  return 'tap';
}

function isTouchCapable() {
  try {
    return typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
  } catch {
    return false;
  }
}

function ensureTouchPadStyles() {
  if (document.getElementById('kl-tp-pad-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-tp-pad-styles';
  s.textContent = `
    .kl-joy-zone { position:absolute; left:0; bottom:0; width:34%; max-width:240px; height:48%; max-height:210px; z-index:5; touch-action:none; }
    .kl-joy-base { position:absolute; left:18px; bottom:18px; width:96px; height:96px; border-radius:50%; border:2.5px solid rgba(155,155,155,0.42); background:rgba(128,128,128,0.12); display:flex; align-items:center; justify-content:center; pointer-events:none; transition:opacity .18s ease; opacity:0.65; }
    .kl-joy-base.active { opacity:0.95; border-color:rgba(186,186,186,0.72); }
    .kl-joy-knob { width:40px; height:40px; border-radius:50%; border:2px solid rgba(190,190,190,0.7); background:rgba(148,148,148,0.34); transform:translate3d(0,0,0); pointer-events:none; }
    .kl-tut-pill { position:absolute; bottom:18px; left:50%; transform:translateX(-50%); z-index:6; pointer-events:none; display:inline-flex; align-items:center; gap:9px; padding:7px 15px; border-radius:999px; background:rgba(18,22,34,0.88); border:1.5px solid rgba(186,186,186,0.55); color:#e6e6e6; font-weight:800; font-size:0.82rem; white-space:nowrap; transition:opacity .28s ease; }
    .kl-tut-pill.hide { opacity:0; }
    .kl-tut-hand { display:inline-block; font-size:1.28rem; line-height:1; }
    .kl-tut-hand.swipe { animation:klTutSwipe 1.15s ease-in-out infinite; }
    .kl-tut-hand.tap { animation:klTutTap 0.9s ease-in-out infinite; }
    .kl-tut-hand.joy { animation:klTutJoy 1.4s ease-in-out infinite; }
    @keyframes klTutSwipe { 0%,100% { transform:translateX(-10px); } 50% { transform:translateX(10px); } }
    @keyframes klTutTap { 0%,100% { transform:translateY(0) scale(1); } 50% { transform:translateY(4px) scale(0.86); } }
    @keyframes klTutJoy { 0%,100% { transform:translate(0,0); } 25% { transform:translate(6px,-4px); } 50% { transform:translate(-6px,-4px); } 75% { transform:translate(0,5px); } }
  `;
  document.head.appendChild(s);
}

function markTutorialSeen(gameId) {
  if (!gameId) return;
  try {
    const ui = loadUiState();
    const list = Array.isArray(ui.seenTutorials) ? ui.seenTutorials : [];
    if (!list.includes(gameId)) saveUiState({ seenTutorials: [...list, gameId] });
  } catch { /* ok */ }
}

/**
 * Montuje mikro-tutorial gestu (pierwsze uruchomienie gry) oraz opcjonalny pływający joystick.
 */
export function mountTouchPad(stageEl, { gameId, isPlGame = false, input, onActivity = null } = {}) {
  const noop = { dismissTutorial: () => {}, resetJoystick: () => {}, destroy: () => {} };
  if (!stageEl || !input) return noop;
  ensureTouchPadStyles();

  const cfg = loadParentConfig();
  const ui = loadUiState();
  const gesture = getGestureKind(gameId);
  const showJoystick = !isPlGame && JOYSTICK_GAME_IDS.has(gameId) && cfg.joystickEnabled !== false && isTouchCapable();
  const seenList = Array.isArray(ui.seenTutorials) ? ui.seenTutorials : [];
  const shouldShowTutorial = !seenList.includes(gameId);

  let destroyed = false;
  let tutTimer = null;
  let tutEl = null;
  let joyZone = null;
  let joyBase = null;
  let joyKnob = null;
  let joyActive = false;
  let joyPointerId = null;
  let originX = 0;
  let originY = 0;

  const dismissTutorial = () => {
    if (!tutEl) return;
    if (tutTimer !== null) { window.clearTimeout(tutTimer); tutTimer = null; }
    markTutorialSeen(gameId);
    tutEl.classList.add('hide');
    const ref = tutEl;
    tutEl = null;
    window.setTimeout(() => ref.remove(), 300);
  };

  if (shouldShowTutorial) {
    tutEl = document.createElement('div');
    tutEl.className = 'kl-tut-pill';
    if (isPlGame) {
      tutEl.innerHTML = `<span class="kl-tut-hand tap">👆</span><span>Spokojnie wskaż odpowiedź!</span>`;
    } else if (gesture === 'joystick') {
      tutEl.innerHTML = `<span class="kl-tut-hand joy">🕹️</span><span>${showJoystick ? 'Steruj kółkiem po lewej!' : 'Strzałki lub przesuń palcem!'}</span>`;
    } else if (gesture === 'swipe_lr') {
      tutEl.innerHTML = `<span class="kl-tut-hand swipe">👆</span><span>Przesuwaj palcem w lewo i prawo!</span>`;
    } else {
      tutEl.innerHTML = `<span class="kl-tut-hand tap">👆</span><span>Stukaj w cele Oka Lewego!</span>`;
    }
    stageEl.appendChild(tutEl);
    tutTimer = window.setTimeout(dismissTutorial, 3200);
  }

  const resetJoystick = () => {
    joyActive = false;
    joyPointerId = null;
    input.k.left = false;
    input.k.right = false;
    input.k.up = false;
    input.k.down = false;
    if (joyBase) {
      joyBase.classList.remove('active');
      joyBase.style.left = '18px';
      joyBase.style.bottom = '18px';
      joyBase.style.top = 'auto';
    }
    if (joyKnob) joyKnob.style.transform = 'translate3d(0,0,0)';
  };

  const applyStickOffset = (dx, dy) => {
    const maxR = 36;
    const dist = Math.hypot(dx, dy);
    const ratio = dist > maxR ? maxR / dist : 1;
    const cx = dx * ratio;
    const cy = dy * ratio;
    if (joyKnob) joyKnob.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;

    const nx = cx / maxR;
    const ny = cy / maxR;
    const dz = 0.28;
    input.k.left = nx < -dz;
    input.k.right = nx > dz;
    input.k.up = ny < -dz;
    input.k.down = ny > dz;
    input.mode = 'touch';
    onActivity?.('touch');
  };

  const onJoyDown = (e) => {
    if (destroyed) return;
    e.stopPropagation();
    dismissTutorial();
    joyActive = true;
    joyPointerId = e.pointerId;
    const rect = joyZone.getBoundingClientRect();
    originX = e.clientX;
    originY = e.clientY;
    if (joyBase) {
      const bx = clamp(e.clientX - rect.left - 48, 8, Math.max(8, rect.width - 104), 18);
      const by = clamp(e.clientY - rect.top - 48, 8, Math.max(8, rect.height - 104), 18);
      joyBase.style.left = `${Math.round(bx)}px`;
      joyBase.style.top = `${Math.round(by)}px`;
      joyBase.style.bottom = 'auto';
      joyBase.classList.add('active');
    }
    try { joyZone.setPointerCapture(e.pointerId); } catch { /* ok */ }
    applyStickOffset(0, 0);
  };

  const onJoyMove = (e) => {
    if (!joyActive || e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    applyStickOffset(e.clientX - originX, e.clientY - originY);
  };

  const onJoyUp = (e) => {
    if (!joyActive || e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    try { joyZone.releasePointerCapture(e.pointerId); } catch { /* ok */ }
    resetJoystick();
  };

  if (showJoystick) {
    joyZone = document.createElement('div');
    joyZone.className = 'kl-joy-zone';
    joyBase = document.createElement('div');
    joyBase.className = 'kl-joy-base';
    joyKnob = document.createElement('div');
    joyKnob.className = 'kl-joy-knob';
    joyBase.appendChild(joyKnob);
    joyZone.appendChild(joyBase);
    stageEl.appendChild(joyZone);

    joyZone.addEventListener('pointerdown', onJoyDown);
    joyZone.addEventListener('pointermove', onJoyMove);
    joyZone.addEventListener('pointerup', onJoyUp);
    joyZone.addEventListener('pointercancel', onJoyUp);
  }

  return {
    dismissTutorial,
    resetJoystick,
    destroy() {
      destroyed = true;
      if (tutTimer !== null) { window.clearTimeout(tutTimer); tutTimer = null; }
      tutEl?.remove(); tutEl = null;
      if (joyZone) {
        joyZone.removeEventListener('pointerdown', onJoyDown);
        joyZone.removeEventListener('pointermove', onJoyMove);
        joyZone.removeEventListener('pointerup', onJoyUp);
        joyZone.removeEventListener('pointercancel', onJoyUp);
        resetJoystick();
        joyZone.remove();
        joyZone = null;
      }
    }
  };
}
