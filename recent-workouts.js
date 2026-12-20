import { LAP_LENGTHS, formatMeters, formatDuration, formatTime, parsePace, validateTarget } from './core.js';
import { readPreferences, trainingInputs } from './preferences.js?v=tables';
import { methods, racePace, raceTime, raceValues, readRace } from './race-calculator.js';
import { calculatePace, paceResult } from './pace-calculator.js?v=pace-tabs';

const LIMIT = 8;
const EDIT_PAUSE = 2500;

// Keep only the inputs needed to reproduce this calculation. In particular,
// restoring a workout must never roll back a calibration or change the theme.
export function workout({ plan, preferences }) {
  const { view, kilometers, lookup, walkMode, walkLimit } = preferences;
  const inputs = trainingInputs(preferences, plan.lane);
  if (view === 'times') return preferences.race;
  if (view === 'pace') return preferences.calculation;
  const target = lookup ?? plan.target;
  const entry = {
    lane: plan.lane, start: plan.start,
    ...(preferences.showTicks === false && { showTicks: false }),
    lookup: target.mode === 'seconds' ? { mode: 'seconds', seconds: target.seconds }
      : { mode: 'pace', pace: formatTime(parsePace(target.pace)) },
  };
  if (view === 'km') {
    // A target in seconds derives its pace from the interval length.
    if (target.mode === 'seconds') entry.distance = inputs.distance;
    return { ...entry, view: 'km', kilometers };
  }
  return { ...entry, view: 'all', ...inputs,
    ...(preferences.timeFormat === 'seconds' && { timeFormat: 'seconds' }),
    ...(inputs.optimize && { walkMode, walkLimit }) };
}

export function readWorkout(value) {
  try {
    const { lane, start, view, distance, distanceCount, kilometers } = value;
    if (view === 'times') return readRace(value);
    if (view === 'pace') return calculatePace(value)?.entry;
    if (!Number.isInteger(lane) || !Number.isFinite(start) || start < 0 || !(start < LAP_LENGTHS[lane])) return;
    const preferences = readPreferences({ ...value, lookup: validateTarget(value.lookup) });
    if (view === 'km') {
      if (kilometers !== preferences.kilometers) return;
    } else if (view !== 'all' || distanceCount !== preferences.distanceCount) return;
    if (view !== 'km' || preferences.lookup.mode === 'seconds') {
      if (distance !== preferences.distance || !Number.isInteger(distance * 10)) return;
    }
    return workout({ plan: { lane, start }, preferences });
  } catch { /* Skip a damaged entry without losing the current session. */ }
}

export function readRecents(raw) {
  if (!Array.isArray(raw)) return [];
  const items = [];
  for (const value of raw.slice(0, LIMIT)) {
    const entry = readWorkout(value);
    if (entry && !items.some(item => sameWorkout(item, entry))) items.push(entry);
  }
  return items;
}

// Recents group the same result across display changes. Favorites keep those choices.
function workoutKey(entry) {
  if (!entry) return;
  if (entry.view === 'pace') return JSON.stringify([entry.view, entry.distance, entry.time, entry.pace]);
  const { timeFormat, showTicks, ...calculation } = entry;
  return JSON.stringify(calculation);
}
export const sameWorkout = (a, b) => workoutKey(a) === workoutKey(b);

export function describeWorkout(entry) {
  if (entry.view === 'times') {
    const { pace, time } = raceValues(entry);
    return { entry, title: entry.distance + ' km', details: methods[entry.method] + ' · Meta de ' + entry.target + ' km',
      target: raceTime(time), equivalent: racePace(pace) + ' min/km' };
  }
  if (entry.view === 'pace') return {
    entry, title: entry.distance + ' km', details: 'Calcular ' + { pace: 'pace', distance: 'distancia', time: 'tiempo' }[entry.mode],
    target: (entry.mode === 'pace' ? paceResult(entry) : entry.pace) + '/km',
    equivalent: (entry.mode === 'time' ? paceResult(entry) : entry.time) + ' en total',
  };
  const { lookup, distance, distanceCount, kilometers, view, lane, start, optimize, walkMode, walkLimit } = entry;
  const pace = lookup.mode === 'pace' ? parsePace(lookup.pace) : lookup.seconds * 1000 / distance;
  const seconds = view === 'km' ? kilometers * pace / 1000
    : lookup.mode === 'seconds' ? lookup.seconds : distance * pace / 1000;
  const title = view === 'km' ? +(kilometers / 1000).toFixed(4) + ' km'
    : entry.laps ? entry.laps + (entry.laps === 1 ? ' vuelta' : ' vueltas') + ' · ' + formatMeters(distance) + ' m'
    : distanceCount + ' × ' + formatMeters(distance) + ' m';
  const paceText = formatTime(Math.round(pace)) + '/km';
  const time = view === 'km' ? formatTime(seconds) : formatDuration(seconds);
  const bySeconds = view !== 'km' && lookup.mode === 'seconds';
  const target = bySeconds ? time : paceText;
  const equivalent = bySeconds ? paceText : time + (view === 'km' || entry.laps ? ' en total' : ' por rep.');
  const details = [['Interior', 'Medio', 'Exterior'][lane]];
  if (start) details.push('Salida a ' + formatMeters(start) + ' m');
  if (entry.timeFormat === 'seconds') details.push('Segundos');
  if (entry.showTicks === false) details.push('Sin marcas de 50 m');
  if (optimize) {
    const strategy = { auto: 'Automática', nearest: 'Más cercana', origin: 'Al inicio', forward: 'Adelante' }[walkMode];
    details.push(strategy + (walkLimit === null ? '' : ' · hasta ' + walkLimit + ' m'));
  }
  return { entry, title, target, equivalent, details: details.join(' · ') };
}

// A rapid sequence of edits normally belongs to one calculation. Explicit
// switches, repeated preset choices and a finished time entry are boundaries.
export function recentWorkouts(saved, initial, now = Date.now) {
  let items = readRecents(saved);
  let current = initial;
  let editedAt = -Infinity;
  let distanceChosen = false;
  function settle() {
    editedAt = -Infinity;
    distanceChosen = false;
  }
  function update(next, action) {
    if (sameWorkout(current, next)) {
      if (action !== 'draft') current = next;
      return items;
    }
    const time = now();
    const switching = action === 'switch' || current?.view !== next.view;
    const separate = switching || time - editedAt >= EDIT_PAUSE || (action === 'preset' && distanceChosen);
    const previous = current && separate
      ? [current, ...items.filter(item => !sameWorkout(item, current) && !sameWorkout(item, next))].slice(0, LIMIT)
      : items;
    // Keep the last completed calculation available even if the browser is
    // closed mid-edit. The digits of the draft never become separate entries.
    if (action === 'draft') return previous;
    items = previous;
    if (separate) distanceChosen = false;
    current = next;
    if (action === 'switch') settle();
    else {
      editedAt = time;
      if (action === 'preset') distanceChosen = true;
    }
    return items;
  }
  return {
    update, settle,
    clear() { items = []; settle(); return items; },
    get items() { return items; },
  };
}
