/**
 * Królestwo Leny v7.0 — Silnik Delikatnej Haptyki (ZERO dźwięku, wyłącznie mikro-wibracje)
 * Krok 11.1 | Cooldown ochronny + bezpieczny fallback dla urządzeń bez wsparcia wibracji
 */

import { loadUiState, saveUiState } from './storage.js';

const PATTERNS = Object.freeze({
  tap: 10,
  hit: 12,
  pou: 12,
  fusion: [14, 24, 18],
  chest: [16, 28, 20, 28, 24],
  win: [14, 24, 18, 24, 24]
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
  const minGap = opts.priority ? 55 : 85;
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
export const hapticFusion = () => triggerHaptic('fusion', { priority: true });
export const hapticChest = () => triggerHaptic('chest', { priority: true });
export const hapticWin = () => triggerHaptic('win', { priority: true });
