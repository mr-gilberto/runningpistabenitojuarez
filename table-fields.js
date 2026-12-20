import { formatTime } from './core.js';
import { formatElapsed } from './map-presentation.js?v=km-input';
import { pickerText, pickerValue, stepPicker } from './value-picker.js?v=table-fields';
import { findRow, maxPace, minPace, tableRange } from './track-tables.js';

const kmSteps = [{ amount: 0.1, label: '100 m' }, { amount: 1, label: '1 km' }];
const meterSteps = [{ amount: 10, label: '10 m' }, { amount: 100, label: '100 m' }];
const secondSteps = [{ amount: 1, label: '1 s' }, { amount: 10, label: '10 s' }];
const seriesPresets = [200, 400, 800, 1000, 2000];
const pacePresets = [270, 300, 330, 360, 420];
const trackDistances = [100, 200, 300, 400, 500, 600, 800, 1000, 1200, 2000];
const trackPaces = Array.from({ length: 10 }, (_, i) => 270 + 30 * i);
const lapTimes = ['1:30', '1:40', '1:45', '1:50', '2:00', '2:10', '2:15', '2:20', '2:30', '2:45'];

function field(id, label, kind, unit, value, steps, presets = []) {
  return { id, label, kind, unit, value, steps, presets, inline: true };
}

export function tableFields(table) {
  const { kind, at, goal, step, start, pace, spacing = 100, limit = 2000 } = table;
  const distance = field('goal', 'Distancia de mi serie', 'meters', 'm', Math.round(goal * 1000), meterSteps, trackDistances);
  distance.secondary = true;
  const rhythm = field(kind === 'duration' ? 'pace' : 'at', 'Tiempo por kilómetro', 'pace', 'min/km',
    formatTime(pace ?? at ?? 360), secondSteps, (['pace', 'series'].includes(kind) ? trackPaces : pacePresets).map(formatTime));
  const interval = field('step', 'Diferencia entre ritmos', 'interval', 's', step, secondSteps, [1, 5, 10, 15, 30]);
  const search = field('at', table.group ? 'Quiero correr' : 'Distancia exacta', 'meters', 'm', at ?? '', meterSteps);
  search.example = String(Math.min(limit, 400));
  const total = field('limit', 'Terminar la tabla en', 'distance', 'km', limit / 1000, kmSteps, [0.5, 1, 2, 3, 4]);
  switch (kind) {
    case 'distance': return table.group ? [search] : [
      field('step', 'Una fila cada', 'meters', 'm', step, meterSteps, [50, 100, 250, 500, 1000]),
      total, { ...search, optional: true },
    ];
    case 'laps': return [field('at', 'Vueltas que completé', 'laps', 'vueltas', at ?? 1,
      [{ amount: 1, label: '1' }, { amount: 5, label: '5' }], [1, 2, 3, 5, 10])];
    case 'duration': return [rhythm, field('at', 'Minutos disponibles', 'minutes', 'min', at ?? 10,
      [{ amount: 1, label: '1 min' }, { amount: 5, label: '5 min' }],
      [3, 5, 8, 10, 15])];
    case 'goal': return [field('goal', 'Quiero correr', 'meters', 'm', Math.round(goal * 1000), meterSteps, seriesPresets),
      field('at', 'Quiero terminar en', 'time', at >= 3600 ? 'h:min:seg' : 'min:seg', pickerText('time', at),
        [{ amount: 1, label: '1 s' }, { amount: 60, label: '1 min' }],
        [270, 300, 360, 420, 480].map(p => pickerText('time', Math.round(goal * p))))];
    case 'clock': return [distance, field('at', 'Tiempo de una vuelta', 'pace', 'min:seg',
      formatTime(at ?? 120), secondSteps, lapTimes)];
    case 'pace': return [distance, rhythm, { ...interval, optional: true }];
    case 'series': return [
      { ...field('start', table.compare ? 'Primera distancia' : 'Distancia de mi serie', 'meters', 'm', start, meterSteps,
        table.compare ? trackDistances : []), secondary: true },
      rhythm,
      ...(table.compare ? [
        { ...field('spacing', 'Metros entre columnas', 'meters', 'm', spacing, meterSteps, [50, 100, 200, 400, 500]), optional: true },
        { ...interval, optional: true },
      ] : []),
    ];
  }
}

export function fieldPatch(table, field, text) {
  const { id, kind } = field;
  if (id === 'at' && table.kind === 'distance' && !table.group && text === '') return { at: undefined };
  const n = table.kind === 'clock' && id === 'at' ? findRow(table, text) : pickerValue(kind, text);
  if (!Number.isInteger(n)) return null;
  if (id === 'goal') {
    if (n < 100 || n > 10000) return null;
    const goal = n / 1000;
    if (table.kind !== 'goal') return { goal };
    const [min, max] = tableRange({ ...table, goal });
    return { goal, at: Math.max(min, Math.min(max, Math.round(table.at * goal / table.goal))) };
  }
  if (id === 'limit') return n <= 10000 ? { limit: n, at: table.at > n ? undefined : table.at } : null;
  if (id === 'step' && kind === 'meters' && n > table.limit) return { step: n, limit: n };
  if (id === 'pace') {
    if (n < minPace || n > maxPace) return null;
    return { pace: n, at: Math.min(table.at ?? 10, tableRange({ ...table, pace: n })[1]) };
  }
  if (id === 'step' && kind === 'meters' && n < 10) return null;
  if (id === 'at') {
    const [min, max] = tableRange(table);
    if ((table.kind !== 'distance' && n < min) || n > max) return null;
  }
  return { [id]: n };
}

export function fieldError(table, field) {
  const [min, max] = tableRange(table);
  if (field.id === 'goal') return 'Escribe de 100 a 10,000 metros enteros.';
  if (field.id === 'limit') return 'Escribe de 0.001 a 10 km en pasos de un metro.';
  if (field.kind === 'meters') return 'Escribe metros enteros entre ' + (field.id === 'step' ? 10 : 1) +
    ' y ' + (field.id === 'at' ? max : 10000) + '.';
  if (field.kind === 'interval') return 'Elige de 1 a 60 segundos.';
  if (field.kind === 'time') return 'Para ' + Math.round(table.goal * 1000) + ' m elige entre ' + formatElapsed(min) + ' y ' + formatElapsed(max) + '.';
  if (field.kind === 'pace' && field.id === 'pace') return 'Escribe de 4:00 a 10:00 min/km.';
  const label = n => field.kind === 'pace' ? formatTime(n) : n;
  return 'Usa un valor entre ' + label(min) + ' y ' + label(max) + ' ' + field.unit + '.';
}

export function nextFieldValue(table, field, change) {
  const next = stepPicker(field.kind, field.value || field.example, change);
  return next !== null && fieldPatch(table, field, next) ? next : null;
}
