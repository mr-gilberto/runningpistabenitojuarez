import { DEFAULT_PLAN, LAP_LENGTHS, validatePlan } from './core.js';
import { defaultCalibration, upgradeDefaultAnchors, upgradeOffsetStart, validateAnchors } from './map.js';
import { readPreferences } from './preferences.js';

export const storageKey = 'pista-bj-session-v1';

export function readPackage(text, { local = false } = {}) {
  if (text.length > 24000) throw new Error('El enlace contiene demasiados datos.');
  const data = JSON.parse(text);
  if (data.version !== 1) throw new Error('Versión de entrenamiento no compatible.');
  const parsedPlan = { ...validatePlan(data.plan), direction: DEFAULT_PLAN.direction };
  let parsedCalibration = defaultCalibration();
  if (data.calibration !== undefined) {
    if (!Array.isArray(data.calibration) || data.calibration.length !== 3) throw new Error('Faltan referencias de carriles.');
    parsedCalibration = data.calibration.map((anchors, index) => {
      const checked = validateAnchors(anchors, LAP_LENGTHS[index]);
      // An offset chosen by dragging is relative to the previously saved origin.
      if (index === parsedPlan.lane && parsedPlan.start !== 0) {
        const updated = upgradeOffsetStart(checked, index, parsedPlan.start);
        parsedPlan.start = updated.start;
        return updated.anchors;
      }
      return upgradeDefaultAnchors(checked, index);
    });
  }
  return {
    plan: parsedPlan, calibration: parsedCalibration,
    preferences: readPreferences(data.preferences, parsedPlan.blocks[0].distance),
    ...(local && { recents: data.recents }),
  };
}

export function persistSession(runtime, key, state) {
  try {
    runtime.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    return false;
  }
  // A loaded share link is a snapshot. Remove it after editing so reload restores
  // the current local draft instead of silently restoring the old shared plan.
  const params = new URLSearchParams(runtime.location.hash.slice(1));
  if (params.has('session') || params.has('ritmos')) {
    try { runtime.history.replaceState(null, '', runtime.location.pathname + runtime.location.search); } catch { /* Storage still preserves the draft. */ }
  }
  return true;
}
