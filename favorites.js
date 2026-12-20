import { PACE_TABLES } from './pace-tables.js';
import { calculatePace } from './pace-calculator.js?v=pace-tabs';
import { describeWorkout, readWorkout } from './recent-workouts.js?v=tables';
import { decimal, tableOptions } from './race-options.js?v=favorites';
import { readTable, describeTable } from './track-tables.js';

// Build a fresh snapshot in a fixed field order, including only the active view.
// Do not retain references to the form or its nested arrays.
export function readFavorite(value, currentOptions) {
  if (value?.view === 'tables') return readTable(value);
  if (value?.view === 'paces') {
    const table = PACE_TABLES.find(item => item.key === value.key);
    return table && { view: 'paces', key: table.key };
  }
  const entry = readWorkout(value);
  if (entry?.view !== 'times') return entry;
  const options = value.options ?? currentOptions;
  const { step, pins } = tableOptions(options);
  const settings = { step, pins: pins.sort((a, b) => a - b), imperial: options?.imperial === true };
  if (entry.method === 'mcmillan') {
    settings.profile = options?.profile === 'speedster' ? 'speedster' : 'endurance_monster';
  }
  if (entry.method === 'daniels') {
    const score = options?.score ?? '';
    const n = typeof score === 'string' ? decimal(score) : NaN;
    if (score !== '' && !(n > 0 && n <= 100)) return;
    settings.score = score === '' ? '' : String(n);
  }
  if (entry.method !== 'mcmillan') delete entry.detailed;
  return { ...entry, options: settings };
}

// Callers supply normalized snapshots. Compare the complete key, not a rounded
// result or the looser comparison used to group edits in Recientes.
export function favoriteKey(entry) {
  if (entry?.view === 'pace') {
    // The derived field records edit history. Only its exact result and the
    // active mode matter when the runner returns to the same inputs.
    const { distance, time, pace } = calculatePace(entry);
    return JSON.stringify([entry.view, entry.mode, distance, time, pace]);
  }
  return JSON.stringify(entry);
}

export function describeFavorite(entry) {
  if (entry.view === 'tables') return describeTable(entry);
  if (entry.view === 'paces') {
    const profile = PACE_TABLES.find(item => item.key === entry.key);
    return { entry, title: 'Tabla de ritmos', details: '10 km en ' + profile.time, target: profile.pace + '/km' };
  }
  const item = describeWorkout(entry);
  if (entry.view !== 'times') return item;
  const { step, imperial, profile, score, pins } = entry.options;
  const details = [item.details];
  if (entry.input === 'pace') details.push('Por ritmo');
  if (entry.detailed) details.push('Modelo por distancia');
  if (profile === 'speedster') details.push('Velocista');
  if (score) details.push('VDOT ' + score);
  if (imperial) details.push('min/mi');
  if (step) details.push('Cada ' + step + ' km');
  if (pins.join(',') !== '3,15') details.push(pins.length ? 'Fijadas ' + pins.join(', ') + ' km' : 'Sin distancias fijadas');
  return { ...item, details: details.join(' · ') };
}
