/**
 * Królestwo Leny — Fasada pamięci lokalnej (v8.0)
 * Re-eksportuje core/storage_base.js oraz core/petstate.js (zero zmian w importach aplikacji)
 */

export * from './storage_base.js';
export * from './petstate.js';

import { loadDeviceCalibration, loadParentConfig, loadSessions } from './storage_base.js';
import { loadPetState } from './petstate.js';

export function exportFullBackup() {
  const { parentPin: _omitPin, ...safeParent } = loadParentConfig();
  return {
    schemaVersion: '8.0',
    exportedAt: new Date().toISOString(),
    deviceCalibration: loadDeviceCalibration(),
    parentConfig: safeParent,
    petState: loadPetState(),
    sessions: loadSessions()
  };
}
