export const LAP_LENGTHS = [350, 357, 364];
export const DEFAULT_PLAN = {
  lane: 1,
  start: 0,
  direction: 1,
  blocks: [{ count: 8, distance: 100 }],
  target: { mode: 'pace', pace: '5:00', seconds: 30 },
  recovery: { mode: 'stay', distance: 100 },
};

export function mod(value, length) {
  const result = ((value % length) + length) % length;
  return result < 1e-8 || length - result < 1e-8 ? 0 : result;
}

export const positionInLap = (station, start, length, direction) => mod(direction * (station - start), length);

export function lapCountOptions(distance, length) {
  numberIn(distance, 1, 10000, 'Escribe una distancia entre 1 y 10,000 metros.');
  if (!LAP_LENGTHS.includes(length)) throw new Error('Selecciona un carril válido.');
  const remainder = mod(distance, length);
  return { laps: Math.floor(distance / length), remainder, min: remainder ? 0 : 1, max: Math.floor((10000 - remainder) / length) };
}

export function distanceWithLaps(distance, length, laps) {
  const options = lapCountOptions(distance, length);
  numberIn(laps, options.min, options.max, 'Escribe entre ' + options.min + ' y ' + options.max + ' vueltas completas.', true);
  return Number((laps * length + options.remainder).toFixed(6));
}

export function parsePace(value) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(String(value));
  if (!match) throw new Error('Escribe el ritmo como 5:00, en minutos y segundos por kilómetro.');
  const seconds = Number(match[1]) * 60 + Number(match[2]);
  if (!seconds) throw new Error('El ritmo debe ser mayor que cero.');
  return seconds;
}

const invalidPlan = (message, field) => Object.assign(new Error(message), { field });

function numberIn(value, min, max, message, integer = false, field = '') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw invalidPlan(message, field);
  }
  return value;
}

export function validatePlan(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('El entrenamiento no es válido.');
  const lane = numberIn(raw.lane, 0, 2, 'Selecciona un carril válido.', true, 'lane');
  const start = numberIn(raw.start, 0, LAP_LENGTHS[lane], 'Revisa la posición de salida.', false, 'start');
  if (start >= LAP_LENGTHS[lane]) throw invalidPlan('La salida debe ser menor que la longitud de una vuelta.', 'start');
  if (![1, -1].includes(raw.direction)) throw invalidPlan('Selecciona el sentido de carrera.', 'direction');
  if (!Array.isArray(raw.blocks) || !raw.blocks.length || raw.blocks.length > 20) throw invalidPlan('Agrega entre 1 y 20 grupos de series.', 'blocks');
  const blocks = raw.blocks.map((block, index) => ({
    count: numberIn(block?.count, 1, 50, 'Escribe entre 1 y 50 repeticiones enteras.', true, 'blocks.' + index + '.count'),
    distance: numberIn(block?.distance, 1, 10000, 'Escribe entre 1 y 10,000 metros por serie.', false, 'blocks.' + index + '.distance'),
  }));
  if (blocks.reduce((total, block) => total + block.count, 0) > 200) throw invalidPlan('El máximo es de 200 series por entrenamiento.', 'blocks');
  if (!['pace', 'seconds'].includes(raw.target?.mode)) throw invalidPlan('Selecciona ritmo o segundos.', 'target.mode');
  const target = {
    mode: raw.target.mode,
    pace: typeof raw.target.pace === 'string' ? raw.target.pace : '5:00',
    seconds: typeof raw.target.seconds === 'number' ? raw.target.seconds : 30,
  };
  if (target.mode === 'pace') {
    try { parsePace(target.pace); } catch (error) { throw invalidPlan(error.message, 'target.pace'); }
    if (!Number.isFinite(target.seconds) || target.seconds < 0.1 || target.seconds > 36000) target.seconds = 30;
  } else numberIn(target.seconds, 0.1, 36000, 'El tiempo por serie debe estar entre 0.1 y 36,000 segundos.', false, 'target.seconds');
  if (!['stay', 'jog', 'fixed'].includes(raw.recovery?.mode)) throw invalidPlan('Selecciona cómo te recuperas.', 'recovery.mode');
  const recovery = {
    mode: raw.recovery.mode,
    distance: raw.recovery.mode === 'jog'
      ? numberIn(raw.recovery.distance, 0, 10000, 'El trote debe medir entre 0 y 10,000 metros.', false, 'recovery.distance')
      : Number.isFinite(raw.recovery.distance) && raw.recovery.distance >= 0 && raw.recovery.distance <= 10000 ? raw.recovery.distance : 100,
  };
  return { lane, start, direction: raw.direction, blocks, target, recovery };
}

export function buildSession(raw) {
  const plan = validatePlan(raw);
  const length = LAP_LENGTHS[plan.lane];
  const pace = plan.target.mode === 'pace' ? parsePace(plan.target.pace) : null;
  const rows = [];
  let start = plan.start;
  plan.blocks.forEach((block, blockIndex) => {
    for (let repetition = 0; repetition < block.count; repetition++) {
      const finish = mod(start + plan.direction * block.distance, length);
      const next = plan.recovery.mode === 'fixed' ? plan.start
        : mod(finish + (plan.recovery.mode === 'jog' ? plan.direction * plan.recovery.distance : 0), length);
      const seconds = pace === null ? plan.target.seconds : block.distance * pace / 1000;
      rows.push({
        index: rows.length, blockIndex, distance: block.distance, start, finish, next,
        laps: Math.floor(block.distance / length), remainder: mod(block.distance, length),
        seconds, pace: seconds * 1000 / block.distance,
      });
      start = next;
    }
  });
  return {
    plan, length, rows,
    workDistance: rows.reduce((total, row) => total + row.distance, 0),
    targetSeconds: rows.reduce((total, row) => total + row.seconds, 0),
    recoveryDistance: plan.recovery.mode === 'jog' ? (rows.length - 1) * plan.recovery.distance : 0,
  };
}

export function kilometerStops(start, length, direction, totalDistance) {
  return Array.from({ length: Math.floor(totalDistance / 1000) }, (_, index) => ({
    kilometer: index + 1,
    travel: (index + 1) * 1000,
    station: mod(start + direction * (index + 1) * 1000, length),
  }));
}

const formatter = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
export const formatMeters = value => formatter.format(Math.abs(value) < 1e-8 ? 0 : value);
export function formatTrackDistance(distance, length) {
  const laps = Math.floor(distance / length);
  const remainder = mod(distance, length);
  if (!laps) return formatMeters(distance) + ' m de recorrido';
  if (!remainder) return laps + (laps === 1 ? ' vuelta completa' : ' vueltas completas');
  return laps + (laps === 1 ? ' vuelta + ' : ' vueltas + ') + formatMeters(remainder) + ' m';
}
export function formatTime(seconds) {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const remainder = tenths % 600;
  const whole = Math.floor(remainder / 10);
  return minutes + ':' + String(whole).padStart(2, '0') + (remainder % 10 ? '.' + remainder % 10 : '');
}
export function formatPace(seconds) {
  const rounded = Math.round(seconds);
  return Math.floor(rounded / 60) + ':' + String(rounded % 60).padStart(2, '0') + ' /km';
}
