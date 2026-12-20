// Browser implementation of running-formulas-mcp (MIT, see LICENSE).
// Public units: km, seconds, seconds per km.
import { models } from './models.js';

// Metric equivalents of the 38 RunCalc events, in ascending order.
// Ratios relative to 5 km from jrc-exp/runcalc at 052fe7e.
export const distances = [
  0.1, 0.2, 0.4, 0.5, 0.6, 0.8, 1, 1.5, 1.6, 1.609344, 2, 2.414016,
  3, 3.2, 3.218688, 4, 4.828032, 5, 6, 6.437376, 8, 8.04672, 10,
  12, 15, 16.09344, 20, 21.0975, 24.14016, 25, 30, 32.18688, 40.2336,
  42.195, 50, 80.4672, 100, 160.9344,
];
const ratios = [
  0.0141, 0.028166667, 0.0589, 0.076833333, 0.094333333, 0.129333333,
  0.170033333, 0.266333333, 0.286233333, 0.2881, 0.3658, 0.450066667,
  0.569266667, 0.6082, 0.612033333, 0.783, 0.957666667, 1, 1.21,
  1.299666667, 1.648, 1.658, 2.076666667, 2.525, 3.217666667, 3.471333333,
  4.377666667, 4.63, 5.357333333, 5.562, 6.764333333, 7.288, 9.226666667,
  9.744, 11.819666667, 21.618333333, 28.482666667, 56.259666667,
];

function nearest(values, n) {
  return values.reduce((a, b) => Math.abs(a - n) <= Math.abs(b - n) ? a : b);
}

function ratio(km) {
  const base = nearest(distances, km);
  return ratios[distances.indexOf(base)] * (km / base) ** 1.06;
}

function polynomial(coefficients, x) {
  return coefficients.reduce((value, c) => value * x + c, 0);
}

function mcmillan(km, seconds, detailed) {
  const fiveK = seconds / ratio(km);
  const meters = km * 1000;
  const bases = Object.keys(models).map(Number);
  const base = detailed ? nearest(bases, meters) : 5000;
  const time = detailed ? seconds * (base / meters) ** 1.06 : fiveK;
  const model = models[base];
  const training = {}, markers = {};
  const estimate = distance => {
    const index = distances.indexOf(distance);
    if (!detailed || index < 0) return fiveK * ratio(distance);
    const result = polynomial(model.races[index], time);
    // Polynomials can diverge at the limits. Avoid presenting a spurious
    // result when the two models differ by more than a factor of two.
    const reference = fiveK * ratios[index];
    return result >= reference / 2 && result <= reference * 2 ? result : null;
  };
  // Do not extrapolate a training model beyond the 1–20 min/km input range.
  if (time >= base * 0.06 && time <= base * 1.2) {
    for (const [key, coefficients] of Object.entries(model.markers)) {
      const pace = polynomial(coefficients, time);
      if (pace > 0) markers[key] = pace;
    }
    const lower = bases.filter(d => d <= meters).at(-1) ?? base;
    const upper = bases.find(d => d >= meters) ?? base;
    for (const [key, bounds] of Object.entries(model.training)) {
      const range = bounds.map((coefficients, index) => {
        if (!detailed || lower === upper) return polynomial(coefficients, time);
        const at = d => polynomial(models[d].training[key][index], seconds);
        const weight = (meters - lower) / (upper - lower);
        return at(lower) * (1 - weight) + at(upper) * weight;
      });
      if (range[0] > 0 && range[1] >= range[0]) training[key] = range;
    }
    const steady = training['stamina/steady-state_runs/1000'];
    if (steady) training['stamina/double/1000'] = [steady[1] - 3.1, steady[1]];
  }
  return { estimate, markers, training };
}

export function vdot(km, seconds) {
  const minutes = seconds / 60;
  const velocity = km * 1000 / minutes;
  const oxygen = -4.6 + 0.182258 * velocity + 0.000104 * velocity ** 2;
  const fraction = 0.8 + 0.1894393 * Math.exp(-0.012778 * minutes) + 0.2989558 * Math.exp(-0.1932605 * minutes);
  return oxygen / fraction;
}

// Solve for equal VDOT at each distance. A single training velocity would
// give the same pace for every race and fail to reproduce the input time.
function danielsTime(km, score) {
  let low = 0;
  let high = km * 3600;
  while (high - low > 0.00001) {
    const mid = (low + high) / 2;
    if (vdot(km, mid) > score) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

// The original calculator uses its marathon velocity iteration for training
// and a fixed 100% effort velocity for its constant-pace projection.
function marathonPace(score) {
  let t = 42195 / (4 * score);
  for (let i = 0; i < 3; i++) {
    const a = 0.298956 * Math.exp(-0.193261 * t);
    const b = 0.189439 * Math.exp(-0.012778 * t);
    const fraction = a + b + 0.8;
    const velocity = 29.54 + 5.000663 * score * fraction - 0.0075 * (score * fraction) ** 2;
    const derivative = (a * 0.19326 + b * 0.012778) * score * (5.000663 - 3 * 0.007546 * fraction);
    t -= (t - 42195 / velocity) / (1 + 42195 * derivative / velocity ** 2);
  }
  return t * 60 / 42.195;
}

function effortPace(effort) {
  return 60000 / (29.54 + 5.000663 * effort - 0.007546 * effort ** 2);
}

export function danielsTraining(score) {
  const adjusted = score < 39 ? score * 2 / 3 + 13 : score;
  const interval = effortPace(adjusted * 0.975);
  return {
    easy_runs: [effortPace(adjusted * 0.7), effortPace(adjusted * 0.62)],
    marathon: [marathonPace(score)],
    threshold: [effortPace((score + adjusted) * 0.44)],
    interval: [interval],
    repetition: [interval - 15],
  };
}

export function predict(method, km, seconds, target, detailed = false) {
  if (!(km >= 0.4 && km <= 160.9344 && target >= 0.1 && target <= 160.9344) || !Number.isFinite(seconds) || seconds < km * 60 || seconds > km * 1200) return null;
  let estimate, score, training = {}, markers = {};
  if (method === 'mcmillan') {
    ({ estimate, training, markers } = mcmillan(km, seconds, detailed));
  } else if (method === 'daniels') {
    score = vdot(km, seconds);
    estimate = distance => danielsTime(distance, score);
    training = danielsTraining(score);
  } else if (method === 'riegel') {
    estimate = distance => seconds * (distance / km) ** 1.06;
  } else return null;

  function race(distance) {
    const time = distance === km ? seconds : estimate(distance);
    return { distance, time, pace: time && time / distance };
  }
  return { races: distances.map(race), goal: race(target), training, markers, score,
    constantTime: score ? target * effortPace(score) : undefined };
}

const mile = 1.609344;
export function convert(unit, value) {
  if (!(value > 0) || !Number.isFinite(value)) return null;
  const pace = { pace: value, mile: value / mile, kmh: 3600 / value, mph: 3600 / (value * mile) }[unit];
  if (!Number.isFinite(pace)) return null;
  return { pace, mile: pace * mile, kmh: 3600 / pace, mph: 3600 / (pace * mile) };
}

// Match Python's round-to-even rule for boundaries such as 92.5 bpm.
function round(value) {
  const lower = Math.floor(value);
  return value - lower === 0.5 && lower % 2 === 0 ? lower : Math.round(value);
}

export function heartRate(age, rest, maximum) {
  if (![age, rest].every(n => Number.isInteger(n) && n > 0)) return null;
  const estimates = {
    Londeree: 206.3 - 0.711 * age, Miller: 217 - 0.85 * age,
    Jackson: 206.9 - 0.67 * age, Whyte: 202 - 0.55 * age,
    Oakland: 191.5 - 0.007 * age ** 2, Tanaka: 208 - 0.7 * age,
    Wisloff: 211 - 0.64 * age, Robergs: 205.8 - 0.685 * age,
  };
  const values = Object.values(estimates);
  const estimated = round(values.reduce((a, b) => a + b) / values.length);
  const max = maximum ?? estimated;
  if (!Number.isInteger(max) || max <= rest) return null;
  const zones = {};
  function zone(names, percent, reserve) {
    for (const name of names) zones[name] = {
      max: percent.map(n => round(n / 100 * max)),
      reserve: reserve.map(n => round(n / 100 * (max - rest) + rest)),
    };
  }
  zone(['recovery_jogs'], [60, 70], [55, 65]);
  zone(['long_runs', 'easy_runs'], [60, 85], [55, 78]);
  zone(['steady-state_runs'], [83, 87], [75, 80]);
  zone(['tempo_runs'], [85, 90], [80, 85]);
  zone(['tempo_intervals'], [87, 92], [82, 87]);
  zone(['cruise'], [87, 92], [85, 90]);
  zone(['speed', 'sprint'], [90, 100], [90, 100]);
  return { estimates, estimated, max, zones };
}
