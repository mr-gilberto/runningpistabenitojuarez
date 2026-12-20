import { allSeries, seriesPresets } from './distance-groups.js';
import { LAP_LENGTHS, formatMeters, formatTime, formatTrackDistance, lapSplits, mod } from './core.js';
import { formatElapsed } from './map-presentation.js?v=km-input';
import { paceClock, readField } from './pace-calculator.js?v=pace-tabs';

export const topics = [
  { label: 'Distancia y vueltas', choices: [
    { id: 'distance', question: '¿Cuántas vueltas doy?' },
    { id: 'intervals', kind: 'distance', question: 'Ver distancias por intervalos', hint: 'Elige la separación entre filas. Por ejemplo, cada 100 m hasta llegar a 2 km.' },
    { id: 'laps', question: '¿Cuántos metros recorrí?' },
    { id: 'duration', question: '¿Cuánto alcanzo a correr?', hint: 'Calcula dónde terminarías si mantienes el mismo ritmo durante todo el recorrido.' },
  ] },
  { label: 'Ritmo y cronómetro', choices: [
    { id: 'pace', question: '¿Cuánto debe durar una vuelta?', hint: 'El ritmo es lo que tardas en correr 1 km. Úsalo para saber qué debe marcar el reloj en cada vuelta.' },
    { id: 'clock', question: '¿A qué ritmo corrí?', hint: 'Usa el tiempo de una vuelta completa para calcular cuánto tardarías en recorrer 1 km.' },
  ] },
  { label: 'Tiempo objetivo', choices: [
    { id: 'goal', question: '¿Qué debe marcar mi reloj?', hint: 'Elige la distancia y el tiempo que quieres hacer. Verás qué debe marcar el cronómetro cada vez que pases por la salida.' },
  ] },
  { label: 'Series en metros', choices: [
    { id: 'series', question: '¿Cuánto dura cada repetición?', hint: 'Una repetición es cada vez que corres la misma distancia. Elige los metros y tu ritmo para calcular su duración.' },
    { id: 'compare', kind: 'series', question: 'Comparar distancias y ritmos', hint: 'Cada fila muestra un ritmo. Lee de izquierda a derecha para comparar cuánto tardarías en recorrer distintas distancias.' },
  ] },
];
export const queries = topics.flatMap(topic => topic.choices);
const kinds = new Set(queries.map(item => item.kind ?? item.id));

export function tableQuery(table) {
  const id = table.kind === 'distance' && !table.group ? 'intervals'
    : table.kind === 'series' && table.compare ? 'compare' : table.kind;
  return queries.find(item => item.id === id);
}

export function selectedValue(table) {
  if (table.kind === 'series' && !table.compare) return table.start;
  return table.at ?? { distance: table.limit, laps: 1, duration: 10, pace: 360, clock: 120, series: 360 }[table.kind];
}

const maxMeters = 10000;
export const longestSeries = allSeries.at(-1);
export const defaultLimit = 2000;
export const minPace = 240;
export const maxPace = 600;
export const laneNames = ['Interior', 'Medio', 'Exterior'];

// Bound generated references only. Manual workouts use the full planner limits.
export function tableRange({ kind, step, goal, pace, limit = maxMeters }) {
  switch (kind) {
    case 'laps': return [1, Math.floor(maxMeters / Math.min(...LAP_LENGTHS)), 1];
    case 'distance': return [Math.min(step ?? 1, limit), limit, step ?? 1];
    case 'clock': return [Math.ceil(minPace * Math.max(...LAP_LENGTHS) / 1000),
      Math.floor(maxPace * Math.min(...LAP_LENGTHS) / 1000), 1];
    case 'duration': return [1, Math.floor(maxMeters * pace / 60000), 1];
    case 'goal': return [Math.ceil(goalMeters(goal) * minPace / 1000), Math.floor(goalMeters(goal) * maxPace / 1000), goal < 1 ? 1 : goal <= 3 ? 5 : 15];
    default: return [minPace, maxPace, step];
  }
}

function validRow(table, n) {
  const [first, max] = tableRange(table);
  const min = table.kind === 'distance' ? 1 : first;
  return Number.isFinite(n) && n >= min && n <= max && Number.isInteger(n * (table.kind === 'distance' ? 10 : 1));
}

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
export const goalMeters = goal => Math.round(goal * 1000);

export function seriesDistances({ start, spacing = 100 }) {
  return Array.from({ length: 4 }, (_, i) => start + i * spacing).filter(n => n <= longestSeries || n === start);
}

// Store only the active controls and the requested row, never generated results.
export function readTable(raw) {
  if (!kinds.has(raw?.kind)) return null;
  const { kind, lane } = raw;
  const table = { view: 'tables', kind, lane: Number.isInteger(lane) && LAP_LENGTHS[lane] ? lane : 0 };
  // Older links and favorites may contain a race filter. Always show the full list.
  if (kind === 'distance' && typeof raw.group === 'string' && raw.group) {
    table.group = 'Todas';
  }
  if (kind === 'distance' && !table.group) {
    table.step = whole(raw.step, 10, maxMeters) ? raw.step : 100;
    table.limit = whole(raw.limit, 1, maxMeters) ? raw.limit : Math.max(defaultLimit, table.step);
  }
  if (kind === 'pace' || kind === 'series') table.step = whole(raw.step, 1, 60) ? raw.step : 5;
  if (kind === 'series') {
    if (raw.compare === true) table.compare = true;
    table.start = whole(raw.start, 1, maxMeters) ? raw.start : 400;
    if (whole(raw.spacing, 1, maxMeters) && raw.spacing !== 100) table.spacing = raw.spacing;
  }
  if (kind === 'duration') table.pace = whole(raw.pace, minPace, maxPace) ? raw.pace : 360;
  if (['goal', 'pace', 'clock'].includes(kind)) {
    table.goal = Number.isFinite(raw.goal) && raw.goal >= 0.1 && raw.goal <= 10 ? +raw.goal.toFixed(3) : 1;
  }
  if (validRow(table, raw.at)) table.at = raw.at;
  else if (kind === 'distance' && table.group) table.at = 400;
  else if (kind === 'goal') table.at = Math.round(table.goal * 360);
  return table;
}

export function inMeters(table) {
  return table.kind === 'distance' && (!!table.group || table.step < 1000);
}

export function findRow(table, text) {
  const { kind } = table;
  const n = inMeters(table) ? (/^\d+(?:[.,]\d?)?$/.test(text) ? Number(text.replace(',', '.')) : NaN)
    : kind === 'clock' && /^\d{2}$/.test(text) && +text >= 30 ? +text
    : kind === 'distance' ? +(readField('distance', text) * 1000).toFixed(1)
    : ['laps', 'duration'].includes(kind) ? (/^\d+$/.test(text) ? Number(text) : NaN)
    : readField(kind === 'goal' ? 'time' : 'pace', text);
  return validRow(table, n) ? n : null;
}

export function rowLabel(table, n) {
  const { kind } = table;
  if (inMeters(table)) return String(n);
  if (kind === 'goal') return paceClock(n, true);
  if (kind === 'distance') return String(+(n / 1000).toFixed(4));
  if (kind === 'laps' || kind === 'duration') return String(n);
  return formatTime(n);
}

export function describeTable(entry) {
  const { kind, lane, goal, pace, step, start, at } = entry;
  const query = tableQuery(entry);
  const details = [laneNames[lane]];
  const unit = { laps: at === 1 ? ' vuelta' : ' vueltas', duration: ' min', pace: ' min/km', series: ' min/km',
    distance: inMeters(entry) ? ' m' : ' km' }[kind] ?? '';
  if (entry.group) details.push('Distancias de series');
  if (goal) details.push(goal + ' km');
  if (pace) details.push(formatTime(pace) + ' min/km');
  if (start) details.push((entry.compare ? seriesDistances(entry).join(', ') : start) + ' m');
  if (entry.limit) details.push('Hasta ' + entry.limit / 1000 + ' km');
  if (step && (kind !== 'series' || entry.compare)) details.push('Cada ' + step + (kind === 'distance' ? ' m' : ' s'));
  return { entry, title: query.question, details: details.join(' · '), target: at ? rowLabel(entry, at) + unit : 'Tablas' };
}

function lapsText(meters, length) {
  const laps = Math.floor(meters / length);
  const extra = mod(meters, length);
  if (!laps) return formatMeters(meters) + ' m';
  const turns = laps + (laps === 1 ? ' vuelta' : ' vueltas');
  return extra ? turns + ' + ' + formatMeters(extra) + ' m' : turns;
}

function columns(table) {
  const { kind, lane, goal } = table;
  const length = LAP_LENGTHS[lane];
  switch (kind) {
    case 'duration': return [['Distancia', 'km'], ['Vueltas + m', laneNames[lane]]];
    case 'goal': return [['Cada km', ''], ['Cada vuelta', length + ' m']];
    case 'pace':
    case 'clock': return laneNames.map((name, i) => [name, lapsText(goalMeters(goal), LAP_LENGTHS[i]), i]);
    case 'series': return seriesDistances(table).map(distance => {
      return [distance + ' m', lapsText(distance, length)];
    });
    default: return laneNames.map((name, i) => [name, LAP_LENGTHS[i] + ' m', i]);
  }
}

function cells(table, n) {
  const { kind, lane, pace, goal } = table;
  if (kind === 'duration') {
    const meters = +(60000 * n / pace).toFixed(1);
    const input = { lane, meters, pace };
    const rounded = Math.round(meters);
    return [{ text: String(rounded / 1000), input }, { text: lapsText(rounded, LAP_LENGTHS[lane]), input }];
  }
  if (kind === 'goal') {
    const input = { lane, meters: goalMeters(goal), pace: n / goal };
    return [{ text: formatElapsed(input.pace), input },
      { text: formatElapsed(n * LAP_LENGTHS[lane] / goalMeters(goal)), input }];
  }
  if (kind === 'series') return seriesDistances(table).map(distance => {
    return { text: formatTime(n * distance / 1000), input: { lane, distance, pace: n } };
  });
  return LAP_LENGTHS.map((length, i) => {
    if (kind === 'laps' && n * length > maxMeters) return null;
    if (kind === 'laps') return { text: formatMeters(n * length) + ' m', input: { lane: i, laps: n } };
    if (kind === 'distance') {
      const input = table.group ? { lane: i, distance: n } : { lane: i, meters: n };
      return { text: lapsText(n, length), input };
    }
    const targetPace = kind === 'clock' ? n * 1000 / length : n;
    const text = kind === 'clock' ? formatTime(Math.round(targetPace)) : formatTime(n * length / 1000);
    return { text, input: { lane: i, meters: goalMeters(goal), pace: targetPace } };
  });
}

// The watch keeps running through complete laps and the final partial lap.
export function goalSchedule({ goal, at, lane }) {
  const length = LAP_LENGTHS[lane];
  const distance = goalMeters(goal);
  const splits = lapSplits({ distance, seconds: at }, length);
  const laps = Math.floor(distance / length);
  const extra = distance % length;
  return {
    total: formatElapsed(at),
    route: laps ? laps + (laps === 1 ? ' vuelta de ' : ' vueltas de ') + length + ' m' + (extra ? ' y ' + extra + ' m más' : '')
      : distance + ' m desde la salida',
    lap: laps ? formatElapsed(splits[0].seconds) : '',
    kilometer: formatElapsed(at / goal),
    input: { lane, meters: distance, pace: at / goal },
    rows: splits.map(({ at: meters, meters: segment, elapsed }, index) => ({
      label: !laps ? 'Meta' : segment < length ? 'Últimos ' + segment + ' m' : 'Vuelta ' + (index + 1),
      distance: formatMeters(meters) + ' m',
      time: formatElapsed(elapsed),
    })),
  };
}

export function routeInstruction(meters, lane) {
  const length = LAP_LENGTHS[lane];
  const laps = Math.floor(meters / length);
  const extra = mod(meters, length);
  if (!laps) return 'Corre ' + formatMeters(meters) + ' m sin completar una vuelta.';
  const turns = laps === 1 ? 'una vuelta' : laps + ' vueltas';
  return 'Da ' + turns + (extra ? ' y corre ' + formatMeters(extra) + ' m más.' : '. Terminas donde saliste.');
}

// Use the selected cell so the answer and the workout opened on the track always agree.
export function tableAnswer(table, input) {
  if (table.kind === 'goal') return null;
  if (!input) return { title: 'Más de 10 km en este carril', detail: 'Elige menos vueltas u otro carril.' };
  const { lane, pace, laps } = input;
  const length = LAP_LENGTHS[lane];
  const meters = input.distance ?? input.meters ?? laps * length;
  const distance = formatMeters(meters) + ' m';
  const route = routeInstruction(table.kind === 'duration' ? Math.round(meters) : meters, lane);
  switch (table.kind) {
    case 'laps': return { title: 'Recorriste ' + distance, detail: (laps === 1 ? '1 vuelta' : laps + ' vueltas') + ' de ' + length + ' m. Terminas donde saliste.' };
    case 'duration': return { title: 'En ' + selectedValue(table) + ' min recorrerás unos ' + formatMeters(Math.round(meters)) + ' m', detail: route };
    case 'pace': return { title: formatElapsed(pace * length / 1000) + ' por vuelta', detail: 'Para ' + distance + ', ' + route.replace(/^./, c => c.toLowerCase()) };
    case 'clock': return { title: formatElapsed(pace) + ' por kilómetro', detail: 'Para ' + distance + ', ' + route.replace(/^./, c => c.toLowerCase()) };
    case 'series': return { title: distance + ' en ' + formatElapsed(pace * meters / 1000), detail: route };
    default: return { title: distance + ' · ' + laneNames[lane], detail: route };
  }
}

export function seriesGrid(table) {
  const { lane, start, at = 360 } = table;
  const length = LAP_LENGTHS[lane];
  const rows = seriesPresets(length, start).map(distance => {
    const input = { lane, distance, pace: at };
    return { n: distance, label: formatMeters(distance) + ' m', cells: [
      { text: lapsText(distance, length), input },
      { text: formatElapsed(at * distance / 1000), input },
    ] };
  });
  return { headers: [['Distancia'], ['Vueltas + metros'], ['Tiempo']], rows };
}

export function referenceGrid(table) {
  const { kind, at } = table;
  const [min, upper, step] = tableRange(table);
  // Longer runs stay available by manual entry without filling a series table with them.
  let max = upper;
  if (kind === 'laps') max = Math.max(at ?? 0, Math.floor(longestSeries / Math.max(...LAP_LENGTHS)));
  if (kind === 'duration') max = Math.max(at ?? 0, Math.floor(longestSeries * table.pace / 60000));
  const values = new Set();
  if (kind === 'distance' && table.group) {
    for (const meters of seriesPresets(LAP_LENGTHS[table.lane])) values.add(meters);
  } else {
    for (let n = min; n <= max; n += step) values.add(n);
    values.add(max);
  }
  // Insert an exact search between its neighbors without moving the regular steps.
  if (at) values.add(at);
  else if (kind === 'pace' || table.compare) values.add(selectedValue(table));
  const first = { laps: ['Vueltas', ''], distance: ['Distancia', inMeters(table) ? 'm' : 'km'], clock: ['Vuelta', 'min:seg'],
    duration: ['Tiempo', 'min'], goal: ['Total', formatMeters(goalMeters(table.goal)) + ' m'] }[kind] ?? ['Ritmo', 'min/km'];
  const rows = [...values].sort((a, b) => a - b).map(n => ({
    n, label: rowLabel(table, n), cells: cells(table, n),
  }));
  const summary = table.goal ? formatMeters(goalMeters(table.goal)) + ' m · ' + laneNames[table.lane] +
    ' · ' + formatTrackDistance(goalMeters(table.goal), LAP_LENGTHS[table.lane]) : '';
  return { headers: [first, ...columns(table)], rows, summary };
}
