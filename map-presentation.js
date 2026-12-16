import { formatMeters } from './core.js';

export function runDistanceText(meters) {
  return formatMeters(meters) + (meters === 1 ? ' m corrido' : ' m corridos');
}

export function completedLaps(row, perRun = false) {
  if (row.laps < 2) return '';
  return row.laps + (perRun ? ' vueltas por serie' : ' vueltas completas');
}

export function runBreakdown(row, length) {
  if (row.laps < 2) return '';
  const turns = row.laps + ' vueltas de ' + formatMeters(length) + ' m';
  return row.remainder ? turns + ' + ' + formatMeters(row.remainder) + ' m' : turns;
}

export function trackMark(offset) {
  return offset ? 'Marca de ' + formatMeters(offset) + ' m' : 'Tu salida inicial';
}

export function finishLocation(offset, length) {
  if (!offset) return 'Terminas en tu salida inicial';
  if (offset > length / 2) return 'Terminas ' + formatMeters(length - offset) + ' m antes de tu salida inicial';
  return 'Terminas en la marca de ' + formatMeters(offset) + ' m';
}

// Map coordinates wrap each circuit. A finish always describes the entire run.
export function runStopLabel(stop, offset, row, oneRun = false) {
  const start = stop.kind === 'start';
  const numbers = start ? stop.starts : stop.finishes;
  const name = start ? 'Salida' : 'Llegada';
  const shared = numbers.length > 1;
  const title = shared ? numbers.length + ' ' + name.toLowerCase() + 's' : oneRun ? name : name + ' ' + numbers[0];
  const detail = start ? trackMark(offset) : shared ? formatMeters(row.distance) + ' m cada una' : runDistanceText(row.distance);
  const laps = start ? '' : completedLaps(row, shared);
  return { title, lines: laps ? [detail, laps] : [detail] };
}

export function walkInstruction(row) {
  return (row.walkDirection < 0 ? 'Retrocede ' : 'Avanza ') + formatMeters(row.walkDistance) + ' m';
}

export function groupSessionStops(rows, filter = 'both') {
  const groups = new Map();
  const add = (station, type, series) => {
    const key = station.toFixed(4);
    if (!groups.has(key)) groups.set(key, { key, station, starts: [], finishes: [] });
    groups.get(key)[type].push(series);
  };
  for (const row of rows) {
    if (filter !== 'finishes') add(row.start, 'starts', row.index + 1);
    if (filter !== 'starts') add(row.finish, 'finishes', row.index + 1);
  }
  return [...groups.values()].sort((a, b) => a.station - b.station);
}

export function sessionMarkerStops(rows, filter, selectedIndex) {
  const stops = groupSessionStops(rows, filter).flatMap(stop => [
    ...(stop.starts.length ? [{ ...stop, key: 'start-' + stop.key, kind: 'start', finishes: [] }] : []),
    ...(stop.finishes.length ? [{ ...stop, key: 'finish-' + stop.key, kind: 'finish', starts: [] }] : []),
  ]);
  const selected = rows.find(row => row.index === selectedIndex);
  if (selected && filter !== 'both') {
    const isStart = filter === 'finishes';
    const station = isStart ? selected.start : selected.finish;
    stops.push({ key: (isStart ? 'start-' : 'finish-') + station.toFixed(4), station,
      kind: isStart ? 'start' : 'finish', starts: isStart ? [selected.index + 1] : [], finishes: isStart ? [] : [selected.index + 1] });
  }
  return stops;
}

export function seriesColorToken(series) {
  const number = Number.isInteger(series) && series > 0 ? series : 1;
  return 'var(--series-' + ((number - 1) % 8 + 1) + ')';
}

export function seriesText(values, max = 4) {
  return values.slice(0, max).join(', ') + (values.length > max ? ' +' + (values.length - max) : '');
}

export function markerNumber(stop, selectedSeries, lapLength) {
  if (stop.distance !== undefined) return String(Math.ceil(stop.distance / lapLength));
  const numbers = stop.kilometers || [...new Set([...stop.finishes, ...stop.starts])].sort((a, b) => a - b);
  const number = !stop.kilometers && numbers.includes(selectedSeries) ? selectedSeries : numbers[0];
  return String(number) + (numbers.length > 1 ? '+' : '');
}

export function groupKilometerStops(stops, lapLength) {
  const groups = new Map();
  for (const stop of stops) {
    const key = stop.station.toFixed(4);
    if (!groups.has(key)) groups.set(key, {
      key: 'km-' + stop.kilometer, station: stop.station, starts: [], finishes: [], kilometers: [], travel: stop.travel,
      lapCount: Math.floor(stop.travel / lapLength), remainder: stop.travel % lapLength,
    });
    groups.get(key).kilometers.push(stop.kilometer);
  }
  return [...groups.values()];
}

function overlap(a, b) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

export function layoutLabels(items, width, height, blockers = [], trackAreas = [], centered = false) {
  const margin = 8;
  const top = 53;
  const bottom = height - 47;
  const placed = [];
  for (const item of items) {
    const labelWidth = Math.min(item.width, width - margin * 2);
    const clamp = (x, y) => ({
      x: Math.max(margin, Math.min(width - labelWidth - margin, x)),
      y: Math.max(top, Math.min(bottom - item.height, y)),
      width: labelWidth, height: item.height,
    });
    const candidates = [];
    if (centered) candidates.push(clamp(item.x - labelWidth / 2, item.y - item.height / 2));
    for (const gap of [22, 48, 78]) {
      for (const y of [-item.height / 2, -item.height - gap, gap]) {
        candidates.push(clamp(item.x + gap, item.y + y));
        candidates.push(clamp(item.x - labelWidth - gap, item.y + y));
      }
    }
    // A bounded fallback also covers tightly packed arrivals near the origin.
    for (let y = top; y <= bottom - item.height; y += 22) {
      for (let x = margin; x <= width - labelWidth - margin; x += 26) candidates.push(clamp(x, y));
    }
    let best;
    let bestCost = Infinity;
    const obstacles = [...placed, ...blockers];
    for (const candidate of candidates) {
      const edgeX = Math.max(candidate.x, Math.min(candidate.x + candidate.width, item.x));
      const edgeY = Math.max(candidate.y, Math.min(candidate.y + candidate.height, item.y));
      const distanceCost = (edgeX - item.x) ** 2 + (edgeY - item.y) ** 2;
      // Overlap penalties cannot improve a candidate farther away than the best one.
      if (distanceCost >= bestCost) continue;
      const collision = obstacles.reduce((total, box) => total + overlap(candidate, box), 0);
      if (collision > .001) continue;
      const trackCover = trackAreas.reduce((total, box) => total + overlap(candidate, box), 0);
      const cost = distanceCost + trackCover * 24;
      if (cost < bestCost) { best = candidate; bestCost = cost; }
      if (bestCost === 0) break;
    }
    if (best) placed.push({ ...item, ...best });
  }
  return placed;
}
