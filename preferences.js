import { DEFAULT_WALK_LIMIT, LAP_LENGTHS, MAX_WALK_LIMIT, WALK_MODES, validateTarget } from './core.js';
import { readRace } from './race-calculator.js';
import { calculatePace } from './pace-calculator.js?v=pace-tabs';

// The shortcuts change only the buttons, never the session.
export const DISTANCE_GROUPS = [
  { name: 'Base', meters: [100, 200, 300, 400, 500, 600, 800, 1000, 1200, 1600, 2000] },
  { name: '10K', meters: [100, 150, 200, 300, 400, 500, 800, 1000, 1200, 2000, 2500] },
  { name: '21K', meters: [100, 200, 300, 400, 500, 800, 1000, 1200, 1600, 2000, 3000] },
  { name: '42K', meters: [100, 200, 400, 500, 800, 1000, 1200, 1600, 2000, 3000, 4000] },
];
const QUICK_DISTANCES = new Set(DISTANCE_GROUPS.flatMap(group => group.meters));

const validDistance = value => typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 10000;

// Kilometer workouts use meters in storage, with the same 0.1 m precision as Pace.
export const validRunMeters = meters => Number.isFinite(meters) && meters >= 1 && meters <= 100000 && Number.isInteger(meters * 10);

// Keep a continuous run within the 10 km interval limit even when switching lanes.
export const MAX_LAPS = Math.floor(10000 / Math.max(...LAP_LENGTHS));

export function trainingInputs(preferences, lane) {
  const { laps, distance, distanceCount, optimize } = preferences;
  return laps ? { laps, distance: laps * LAP_LENGTHS[lane], distanceCount: 1, optimize: false }
    : { distance, distanceCount, optimize };
}

export function readPreferences(raw, fallbackDistance = 100) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const distance = validDistance(data.distance) ? data.distance : validDistance(fallbackDistance) ? fallbackDistance : 100;
  // Older links with optimization already on used the nearest reference.
  const walkMode = WALK_MODES.includes(data.walkMode) ? data.walkMode : data.optimize === true ? 'nearest' : 'auto';
  const legacyDefault = !data.walkMode && walkMode === 'auto' && data.walkLimit === DEFAULT_WALK_LIMIT;
  const hasLimit = !legacyDefault && Number.isInteger(data.walkLimit) && data.walkLimit >= 0 && data.walkLimit <= MAX_WALK_LIMIT;
  const recent = Array.isArray(data.customDistances) ? data.customDistances.slice(0, 20) : [];
  const calculation = calculatePace(data.calculation)?.entry;
  const race = readRace(data.race);
  let lookup;
  if (data.lookup) {
    try { lookup = validateTarget(data.lookup); } catch { /* Older plans use their own target. */ }
  }
  return {
    distance,
    ...(Number.isInteger(data.laps) && data.laps >= 1 && data.laps <= MAX_LAPS && { laps: data.laps }),
    ...(DISTANCE_GROUPS.some(group => group.name === data.shortcuts) && { shortcuts: data.shortcuts }),
    optimize: data.optimize === true,
    walkMode,
    walkLimit: hasLimit ? data.walkLimit : null,
    ...(lookup && { lookup }),
    distanceCount: Number.isInteger(data.distanceCount) && data.distanceCount >= 1 && data.distanceCount <= 50 ? data.distanceCount : 1,
    ...(race && { race }),
    view: data.view === 'times' && race ? 'times' : data.view === 'pace' && calculation ? 'pace' : ['distance', 'all', 'km', 'paces'].includes(data.view) ? data.view : 'all',
    ...(calculation && { calculation }),
    ...(data.paceTable === 1 && { paceTable: 1 }),
    customDistances: [...new Set([distance, ...recent].filter(value => validDistance(value) && !QUICK_DISTANCES.has(value)))].slice(0, 3),
    showTicks: typeof data.showTicks === 'boolean' ? data.showTicks : true,
    markerFilter: ['finishes', 'starts', 'both'].includes(data.markerFilter) ? data.markerFilter : 'finishes',
    kilometers: validRunMeters(data.kilometers) ? data.kilometers : 5000,
  };
}
