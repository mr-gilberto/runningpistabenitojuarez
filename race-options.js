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
  if (saved?.step === undefined && pins.length === 3 && pins[0] === 0.4 && pins[1] === 3 && pins[2] === 15) {
    return { step, pins: [3, 15] };
  }
  return { step, pins: [...new Set(pins.filter(km =>
    Number.isFinite(km) && km >= 0.1 && km <= 160.9344 && !popular.includes(km)))] };
}

export const units = { pace: 'min/km', kmh: 'km/h', mile: 'min/mi', mph: 'mph' };

export function decimal(text) {
  return /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : NaN;
}

export function readRaceOptions(saved) {
  const options = {
    ...tableOptions(saved),
    profile: saved?.profile === 'speedster' ? 'speedster' : 'endurance_monster',
    age: '', rest: '', max: '', unit: 'pace', amount: '', score: '', imperial: saved?.imperial === true,
  };
  for (const key of ['age', 'rest', 'max', 'amount', 'score']) {
    if (typeof saved?.[key] === 'string') options[key] = saved[key].slice(0, 12);
  }
  if (typeof saved?.unit === 'string' && Object.hasOwn(units, saved.unit)) options.unit = saved.unit;
  options.sourceUnit = typeof saved?.sourceUnit === 'string' && Object.hasOwn(units, saved.sourceUnit) ? saved.sourceUnit : options.unit;
  return options;
}
