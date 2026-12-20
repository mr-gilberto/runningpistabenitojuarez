import { optimizeRoute } from './route-optimizer.js';

export const LAP_LENGTHS = [350, 357, 364];
export const DEFAULT_WALK_LIMIT = 65;
export const WALK_MODES = ['auto', 'nearest', 'origin', 'forward'];
export const MAX_WALK_LIMIT = Math.max(...LAP_LENGTHS);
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

export function validateTarget(raw) {
  if (!['pace', 'seconds'].includes(raw?.mode)) throw invalidPlan('Selecciona ritmo o segundos.', 'target.mode');
  const target = {
    mode: raw.mode,
    pace: typeof raw.pace === 'string' ? raw.pace : '5:00',
    seconds: typeof raw.seconds === 'number' ? raw.seconds : 30,
  };
  if (target.mode === 'pace') {
    try { parsePace(target.pace); } catch (error) { throw invalidPlan(error.message, 'target.pace'); }
    if (!Number.isFinite(target.seconds) || target.seconds < 0.1 || target.seconds > 36000) target.seconds = 30;
  } else numberIn(target.seconds, 0.1, 36000, 'El tiempo por serie debe estar entre 0.1 y 36,000 segundos.', false, 'target.seconds');
  return target;
}

export function lookupTarget(mode, value) {
  let text = String(value).trim().replace(',', '.');
  // A clock is an input format only. Sessions always store repetition times in seconds.
  // Numeric phone keyboards often lack a colon. Accept 530 as well as 5:30.
  if (mode === 'clock' || mode === 'pace') text = text.replace(/^(\d{1,3})(\d{2})(\.\d+)?$/, '$1:$2$3');
  if (mode === 'pace') text = text.replace('.', ':');
  text = text.replace(/^(\d+):(\d?)$/, (_, minutes, seconds) => minutes + ':' + seconds.padStart(2, '0'));
  if (mode === 'seconds' || mode === 'clock') {
    const clock = /^(\d{1,3}):([0-5]\d(?:\.\d+)?)$/.exec(text);
    const seconds = clock ? Number(clock[1]) * 60 + Number(clock[2])
      : /^(?:\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
    return validateTarget({ mode: 'seconds', seconds });
  }
  const pace = /^\d{1,2}$/.test(text) ? text + ':00' : text;
  return validateTarget({ mode, pace });
}

export function stepTarget(mode, current, change) {
  const seconds = Math.round(current) + change;
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > (mode === 'pace' ? 5999 : 36000)) return null;
  return validateTarget(mode === 'pace' ? { mode, pace: formatTime(seconds) } : { mode, seconds });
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
  const target = validateTarget(raw.target);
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
  return calculateSession(validatePlan(raw));
}

function calculateSession(plan, { walkAt, walkLimit = 0 } = {}) {
  const length = LAP_LENGTHS[plan.lane];
  const pace = plan.target.mode === 'pace' ? parsePace(plan.target.pace) : null;
  const rows = [];
  // Keep the user's reference fixed. Only the start of the run moves.
  let origin = plan.start;
  let walked = 0;
  let travel = 0;
  plan.blocks.forEach((block, blockIndex) => {
    for (let repetition = 0; repetition < block.count; repetition++) {
      // The athlete is already at the first start. Only connect consecutive runs.
      const requestedWalk = rows.length && walkAt ? walkAt(rows.length, origin - plan.start) : 0;
      const approach = Math.abs(requestedWalk) <= walkLimit + 1e-8 ? requestedWalk : 0;
      const walkDistance = Math.abs(approach);
      const start = approach ? mod(origin + approach, length) : origin;
      if (approach && rows.length) rows.at(-1).next = start;
      const finish = mod(start + plan.direction * block.distance, length);
      const next = plan.recovery.mode === 'fixed' ? plan.start
        : plan.recovery.mode === 'jog' ? mod(finish + plan.direction * plan.recovery.distance, length) : finish;
      const seconds = pace === null ? plan.target.seconds : block.distance * pace / 1000;
      rows.push({
        index: rows.length, blockIndex, distance: block.distance, start, finish, next,
        origin, requestedWalk, walkDistance, walkDirection: Math.sign(approach), travelBefore: travel,
        laps: Math.floor(block.distance / length), remainder: mod(block.distance, length),
        seconds, pace: seconds * 1000 / block.distance,
      });
      walked += walkDistance;
      travel += walkDistance + block.distance;
      origin = next;
    }
  });
  return {
    plan, length, rows, walk: walked ? { distance: walked } : null,
    workDistance: plan.blocks.reduce((total, block) => total + block.count * block.distance, 0),
    targetSeconds: rows.reduce((total, row) => total + row.seconds, 0),
    recoveryDistance: plan.recovery.mode === 'jog' ? (rows.length - 1) * plan.recovery.distance : 0,
  };
}

export function kilometerStops(start, length, direction, totalDistance) {
  // Always include the finish, even when the last kilometer is incomplete.
  return Array.from({ length: Math.ceil(totalDistance / 1000) }, (_, index) => {
    const travel = Math.min(totalDistance, (index + 1) * 1000);
    return { kilometer: +(travel / 1000).toFixed(4), travel, station: mod(start + direction * travel, length) };
  });
}

function signedGap(distance, length) {
  const offset = mod(distance, length);
  return offset > length / 2 ? offset - length : offset;
}

export function nearestFinishReference(distance, length, oppositeOffset = length / 2) {
  // Negative means the finish is before the reference, positive means past it.
  const fromStart = signedGap(distance, length);
  const fromOpposite = signedGap(distance - oppositeOffset, length);
  // Fractional distances accumulated across laps can turn a tie into a tiny difference.
  const opposite = Math.abs(fromOpposite) + 1e-8 < Math.abs(fromStart);
  const delta = opposite ? fromOpposite : fromStart;
  return { opposite, delta: Math.abs(delta) < 1e-8 ? 0 : delta };
}

function walkingOffset(distance, length, mode, oppositeOffset = length / 2) {
  // Shift the start by the opposite of the signed gap. The run stays counterclockwise.
  if (mode === 'origin') return signedGap(-distance, length);
  if (mode === 'forward') return Math.min(mod(-distance, length), mod(oppositeOffset - distance, length));
  return -nearestFinishReference(distance, length, oppositeOffset).delta || 0;
}

export function buildDistanceSession(plan, distance, count, optimize = false, {
  walkMode = 'nearest', walkLimit = walkMode === 'auto' ? null : DEFAULT_WALK_LIMIT, oppositeOffset,
} = {}) {
  const validated = validatePlan({ ...plan, direction: DEFAULT_PLAN.direction, blocks: [{ count, distance }], recovery: { mode: 'stay', distance: plan.recovery.distance } });
  const length = LAP_LENGTHS[validated.lane];
  if (optimize && !WALK_MODES.includes(walkMode)) throw new Error('Elige una opción de caminata.');
  let route, walkAt;
  if (optimize) {
    if (walkMode === 'auto' && walkLimit === null) walkLimit = length / 2;
    numberIn(walkLimit, 0, MAX_WALK_LIMIT, 'Revisa el límite de caminata.');
    if (walkMode === 'auto') {
      route = optimizeRoute(length, distance, count, walkLimit);
      walkAt = index => route.walks[index];
    } else {
      walkAt = (_, position) => walkingOffset(position, length, walkMode, oppositeOffset);
    }
  }
  const session = calculateSession(validated, { walkAt, walkLimit });
  const reference = nearestFinishReference(session.rows.at(-1).finish - validated.start, length, oppositeOffset);
  return { ...session, reference, ...(route && { autoRoute: { startCount: route.startCount, maxWalk: route.maxWalk } }) };
}

// Each repetition starts its own clock. Derive every pass from the unrounded
// target, so rounding a lap for display cannot accumulate over a long run.
export function lapSplits({ distance, seconds }, length) {
  return Array.from({ length: Math.ceil(distance / length) }, (_, index) => {
    const at = Math.min(distance, (index + 1) * length);
    const meters = at - index * length;
    return {
      at, meters,
      seconds: seconds * meters / distance,
      elapsed: at === distance ? seconds : seconds * at / distance,
    };
  });
}

const formatter = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
export const formatMeters = value => formatter.format(Math.abs(value) < 1e-8 ? 0 : value);
export const formatSeconds = seconds => formatter.format(Math.round(seconds * 10) / 10);
export const formatDuration = seconds => Math.round(seconds * 10) >= 600 ? formatTime(seconds) : formatSeconds(seconds) + ' s';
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
