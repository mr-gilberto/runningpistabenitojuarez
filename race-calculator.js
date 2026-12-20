import { paceClock, readField } from './pace-calculator.js?v=pace-tabs';

export const methods = { mcmillan: 'McMillan', daniels: 'Daniels', riegel: 'Riegel' };
// International means from Runbundle (September 2026). The 1K shortcut
// uses Garmin's global training pace instead of a race finish time.
const runbundle = 'https://runbundle.com/stats/average-race-times/';
export const racePresets = [
  { km: 1, label: '1K', time: '5:39', source: 'https://www.runnersworld.com/uk/training/a69859111/average-1km-run-time/' },
  { km: 5, label: '5K', time: '33:28', source: runbundle + '5k/' },
  { km: 10, label: '10K', time: '1:06:26', source: runbundle + '10k' },
  { km: 21.0975, label: '21K', name: 'medio maratón', time: '2:13:52', source: runbundle + 'half-marathon' },
  { km: 42.195, label: '42K', name: 'maratón', time: '4:43:37', source: runbundle + 'marathon' },
];

export function presetMark(preset, form) {
  const { km, time } = preset;
  const patch = { distance: String(km), input: 'time', value: time };
  if (form && km === raceDistance(form.target)) {
    const previous = raceDistance(form.distance);
    if (previous !== km && previous >= 0.4 && previous <= 160.9344) patch.target = String(previous);
  }
  return patch;
}

export const exampleRace = {
  view: 'times', method: 'mcmillan', ...presetMark(racePresets.find(item => item.km === 5)), target: '10',
};

export function raceDistance(raw) {
  const text = String(raw).trim().replace(',', '.');
  return /^(?:\d{1,3}(?:\.\d{0,6})?|\.\d{1,6})$/.test(text) ? Number(text) : NaN;
}

// Store one source of truth. Projected times and rounded paces never feed back into the mark.
export function raceValues(form) {
  const distance = raceDistance(form.distance);
  const target = raceDistance(form.target);
  const value = readField(form.input, form.value);
  const time = form.input === 'time' ? value : value * distance;
  const pace = form.input === 'pace' ? value : value / distance;
  const distanceError = distance >= 0.4 && distance <= 160.9344 ? '' : 'Usa una distancia entre 0.4 y 160.9344 km.';
  let inputError = '';
  if (!(value > 0)) inputError = form.input === 'time' ? 'Usa 25:00, 2500 o 1:30:00.' : 'Usa 5:30 o 530.';
  else if (!(pace >= 60 && pace <= 1200)) inputError = 'El ritmo debe estar entre 1:00 y 20:00 min/km.';
  const targetError = target >= 0.1 && target <= 160.9344 ? '' : 'Usa una meta entre 0.1 y 160.9344 km.';
  return { distance, target, time, pace, distanceError, inputError, error: distanceError || inputError, targetError };
}

export function readRace(form) {
  if (!form || typeof form.method !== 'string' || !Object.hasOwn(methods, form.method) || !['time', 'pace'].includes(form.input)) return null;
  const { distance, target, error, targetError } = raceValues(form);
  if (error || targetError) return null;
  return {
    view: 'times', method: form.method, distance: String(distance), input: form.input,
    value: paceClock(readField(form.input, form.value), form.input === 'time'), target: String(target),
    ...(form.detailed === true && { detailed: true }),
  };
}

export function raceTime(seconds) {
  return seconds > 0 && Number.isFinite(seconds)
    ? paceClock(seconds < 600 ? Math.round(seconds * 10) / 10 : Math.round(seconds), true) : '—';
}

export function racePace(seconds) {
  return seconds > 0 && Number.isFinite(seconds) ? paceClock(Math.round(seconds)) : '—';
}
