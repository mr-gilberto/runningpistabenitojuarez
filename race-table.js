import { predict } from './vendor/running-formulas/index.js';
import { racePresets } from './race-calculator.js?v=km-table';

export const popular = racePresets.map(item => item.km);
export const tableViews = [
  { step: 0, label: 'Resumen' },
  { step: 1, label: 'Cada 1 km' },
  { step: 5, label: 'Cada 5 km' },
];

export function tableOptions(saved) {
  const step = tableViews.find(view => view.step === saved?.step)?.step ?? 0;
  const pins = Array.isArray(saved?.pins) ? saved.pins : [3, 15];
  // Older sessions automatically pinned a 400 m race alongside 3 and 15 km.
  if (saved?.step === undefined && pins.join(',') === '0.4,3,15') return { step, pins: [3, 15] };
  return { step, pins: [...new Set(pins.filter(km =>
    Number.isFinite(km) && km >= 0.1 && km <= 160.9344 && !popular.includes(km)))] };
}

export function raceRows(result, values, method, detailed, options) {
  if (!result) return [];
  const { distance, time } = values;
  const { step } = options;
  const targets = step
    ? Array.from({ length: Math.floor(160 / step) }, (_, index) => (index + 1) * step)
    : [...new Set([...popular, ...options.pins, distance, result.goal.distance])].sort((a, b) => a - b);

  // Reuse the library's event predictions. Other rows use the same calculation as the goal field.
  const known = new Map(result.races.map(row => [row.distance, row]));
  known.set(result.goal.distance, result.goal);
  return targets.map(km => known.get(km) ?? predict(method, distance, time, km, detailed).goal);
}
