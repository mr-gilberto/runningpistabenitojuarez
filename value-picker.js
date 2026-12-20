import { lookupTarget, parsePace, stepTarget } from './core.js';
import { raceDistance } from './race-calculator.js?v=km-table';
import { paceClock, readField, stepPaceField } from './pace-calculator.js?v=picker';

const wholeUnits = {
  laps: { label: 'Vueltas', max: 28 },
  minutes: { label: 'Minutos', max: 100 },
  interval: { label: 'Segundos', max: 60 },
};

// Wheel values use meters, seconds or whole repetitions. Manual entry keeps
// the same units and shortcuts as the field that opened the dialog.
export function pickerValue(kind, raw) {
  const text = String(raw).trim().replace(',', '.');
  if (wholeUnits[kind]) return /^\d+$/.test(text) && +text >= 1 && +text <= wholeUnits[kind].max ? +text : NaN;
  if (kind === 'count' || kind === 'meters') {
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text)) return NaN;
    const value = Number(text);
    if (kind === 'count') return Number.isInteger(value) && value >= 1 && value <= 50 ? value : NaN;
    return value >= 1 && value <= 10000 && Number.isInteger(value * 10) ? value : NaN;
  }
  if (kind === 'clock' || kind === 'seconds' || kind === 'rhythm') {
    try {
      const target = lookupTarget(kind === 'rhythm' ? 'pace' : kind, text);
      return kind === 'rhythm' ? parsePace(target.pace) : target.seconds;
    } catch {
      return NaN;
    }
  }
  if (kind === 'raceDistance') {
    const km = raceDistance(text);
    return km > 0 ? +(km * 1000).toFixed(3) : NaN;
  }
  const value = readField(kind, text);
  if (!(value > 0)) return NaN;
  return kind === 'distance' ? +(value * 1000).toFixed(1) : value;
}

export function pickerText(kind, value) {
  if (kind === 'raceDistance') return String(+(value / 1000).toFixed(6));
  if (kind === 'distance') return String(+(value / 1000).toFixed(4));
  if (wholeUnits[kind] || ['count', 'meters', 'seconds'].includes(kind)) return String(value);
  return paceClock(value, kind === 'time');
}

// Keep adjustments local to the dialog until the runner confirms.
export function stepPicker(kind, raw, change) {
  if (['distance', 'time', 'pace'].includes(kind)) return stepPaceField(kind, raw, change);
  const value = pickerValue(kind, raw);
  if (!Number.isFinite(value)) return null;
  if (kind === 'raceDistance') {
    const next = value + change * 1000;
    return next > 0 ? pickerText(kind, next) : null;
  }
  if (wholeUnits[kind] || kind === 'count' || kind === 'meters') {
    const max = wholeUnits[kind]?.max ?? (kind === 'count' ? 50 : 10000);
    const next = Math.max(1, Math.min(max, +(value + change).toFixed(1)));
    return next === value ? null : String(next);
  }
  const target = stepTarget(kind === 'rhythm' ? 'pace' : 'seconds', value, change);
  if (!target) return null;
  return kind === 'rhythm' ? target.pace : pickerText(kind, target.seconds);
}

export function pickerColumns(kind, value) {
  const n = Number.isFinite(value) ? value : 0;
  const column = (label, max, scale, part, digits = 2, min = 0) =>
    ({ label, max, scale, part, digits, min });
  if (wholeUnits[kind]) return [column(wholeUnits[kind].label, wholeUnits[kind].max, 1, n || 1, 1, 1)];
  if (kind === 'count') return [column('Repeticiones', 50, 1, n || 1, 1, 1)];
  if (['meters', 'distance', 'raceDistance'].includes(kind)) {
    const maxKm = { meters: 10, distance: 99, raceDistance: 160 };
    return [
      column('Kilómetros', maxKm[kind], 1000, Math.floor(n / 1000), 1),
      column('Metros', 999, 1, +(n % 1000).toFixed(kind === 'raceDistance' ? 3 : 1), 3),
    ];
  }
  const pace = kind === 'pace' || kind === 'rhythm';
  return [
    ...(pace ? [] : [column('Horas', kind === 'time' ? 99 : 10, 3600, Math.floor(n / 3600))]),
    column('Minutos', pace ? 99 : 59, 60, pace ? Math.floor(n / 60) : Math.floor(n / 60) % 60),
    column('Segundos', 59, 1, +(n % 60).toFixed(3)),
  ];
}

export function wheelText(kind, columns) {
  const value = columns.reduce((sum, column) => sum + column.part * column.scale, 0);
  return pickerText(kind, +value.toFixed(3));
}

export const pickerHints = {
  laps: 'Escribe el número de vueltas completas, de 1 a 28.',
  minutes: 'Escribe cuántos minutos tienes para correr.',
  interval: 'Escribe de 1 a 60 segundos.',
  count: 'Escribe de 1 a 50 repeticiones.',
  meters: 'De 1 a 10,000 m. Puedes usar décimas, como 357.5.',
  raceDistance: 'Escribe los kilómetros. Para 400 m, usa 0.4.',
  distance: 'Escribe la distancia en km. Para 400 m, usa 0.4.',
  pace: 'Escribe 530 para 5:30 min/km.',
  rhythm: 'Escribe 530 para 5:30 min/km. Máximo 99:59.',
  time: 'Usa 2500 para 25:00 o 13000 para 1:30:00.',
  clock: 'Escribe 130 para 1:30. Máximo 600 minutos.',
  seconds: 'De 0.1 a 36,000 s. Por ejemplo, 90 equivale a 1:30.',
};
