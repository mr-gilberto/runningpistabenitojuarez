import { DEFAULT_WALK_LIMIT, LAP_LENGTHS, MAX_WALK_LIMIT, WALK_MODES, validateTarget } from './core.js';
import { readRace } from './race-calculator.js';
import { calculatePace } from './pace-calculator.js?v=pace-tabs';
import { readTable } from './track-tables.js';
import { allSeries } from './distance-groups.js';

const QUICK_DISTANCES = new Set(allSeries);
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
  const reference = readTable(data.reference);
  let lookup;
  if (data.lookup) {
    try { lookup = validateTarget(data.lookup); } catch { /* Older plans use their own target. */ }
  }
  return {
    distance,
    ...(data.timeFormat === 'seconds' && { timeFormat: 'seconds' }),
    ...(Number.isInteger(data.laps) && data.laps >= 1 && data.laps <= MAX_LAPS && { laps: data.laps }),
    optimize: data.optimize === true,
    walkMode,
    walkLimit: hasLimit ? data.walkLimit : null,
    ...(lookup && { lookup }),
    distanceCount: Number.isInteger(data.distanceCount) && data.distanceCount >= 1 && data.distanceCount <= 50 ? data.distanceCount : 1,
    ...(race && { race }),
    ...(reference && { reference }),
    view: data.view === 'tables' && reference ? 'tables' : data.view === 'times' && race ? 'times' : data.view === 'pace' && calculation ? 'pace' : ['distance', 'all', 'km', 'paces'].includes(data.view) ? data.view : 'all',
    ...(calculation && { calculation }),
    ...(data.paceTable === 1 && { paceTable: 1 }),
    customDistances: [...new Set([distance, ...recent].filter(value => validDistance(value) && !QUICK_DISTANCES.has(value)))].slice(0, 3),
    showTicks: typeof data.showTicks === 'boolean' ? data.showTicks : true,
    markerFilter: ['finishes', 'starts', 'both'].includes(data.markerFilter) ? data.markerFilter : 'finishes',
    kilometers: validRunMeters(data.kilometers) ? data.kilometers : 5000,
  };
}
