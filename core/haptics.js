/**
 * Królestwo Leny v7.2 — Silnik Ultra-Delikatnej Haptyki (ZERO dźwięku, mikro-impulsy 4–8 ms)
 * Krok 13.1 | Cooldown ochronny + bezpieczny fallback dla urządzeń bez wsparcia wibracji
 */

import { loadUiState, saveUiState } from './storage.js';

const PATTERNS = Object.freeze({
  tap: 4,
  hit: 5,
  pou: 5,
  purr: [4, 45, 4],
  dropStep: 6,
  dropUpgrade: [6, 36, 8],
  fusion: [6, 36, 7],
  chest: [7, 42, 8],
  win: [6, 42, 8]
});

let lastVibeAt = 0;

export function isHapticsSupported() {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  } catch {
    return false;
  }
}

export function isHapticsEnabled() {
  try {
    return loadUiState().hapticsEnabled !== false;
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled) {
  const next = Boolean(enabled);
  try {
    saveUiState({ hapticsEnabled: next });
  } catch { /* ok */ }
  if (!next) stopHaptics();
  return next;
}

export function toggleHaptics() {
  return setHapticsEnabled(!isHapticsEnabled());
}

export function stopHaptics() {
  if (!isHapticsSupported()) return;
  try {
    navigator.vibrate(0);
  } catch { /* ok */ }
}

export function triggerHaptic(kind = 'tap', opts = {}) {
  if (!isHapticsEnabled() || !isHapticsSupported()) return false;
  const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  const minGap = opts.priority ? 75 : 110;
  if (now - lastVibeAt < minGap) return false;

  const pattern = PATTERNS[kind] ?? PATTERNS.tap;
  try {
    const ok = navigator.vibrate(pattern);
    if (ok !== false) lastVibeAt = now;
    return Boolean(ok);
  } catch {
    return false;
  }
}

export const hapticTap = () => triggerHaptic('tap');
export const hapticHit = () => triggerHaptic('hit');
export const hapticPou = () => triggerHaptic('pou');
export const hapticPurr = () => triggerHaptic('purr', { priority: true });
export const hapticDropStep = () => triggerHaptic('dropStep', { priority: true });
export const hapticDropUpgrade = () => triggerHaptic('dropUpgrade', { priority: true });
export const hapticFusion = () => triggerHaptic('fusion', { priority: true });
export const hapticChest = () => triggerHaptic('chest', { priority: true });
export const hapticWin = () => triggerHaptic('win', { priority: true });
