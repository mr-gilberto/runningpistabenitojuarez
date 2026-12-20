import { predict } from './vendor/running-formulas/index.js';
export { popular, tableOptions, tableViews } from './race-options.js?v=favorites';
import { popular } from './race-options.js?v=favorites';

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
