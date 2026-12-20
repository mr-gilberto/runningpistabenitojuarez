import { formatMeters, formatTime, formatTrackDistance, mod } from './core.js';

export function runDistanceText(meters) {
  return formatMeters(meters) + (meters === 1 ? ' m corrido' : ' m corridos');
}

export function completedLaps(row, perRun = false) {
  if (row.laps < 2) return '';
  return row.laps + (perRun ? ' vueltas por repetición' : ' vueltas completas');
}

export function runBreakdown(row, length) {
  if (row.laps < 2) return '';
  const turns = row.laps + ' vueltas de ' + formatMeters(length) + ' m';
  return row.remainder ? turns + ' + ' + formatMeters(row.remainder) + ' m' : turns;
}

export function trackMark(offset) {
  return offset ? 'Marca de ' + formatMeters(offset) + ' m' : 'Punto inicial';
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
  const name = start ? 'Salida' : 'Meta';
  const shared = numbers.length > 1;
  const title = shared ? numbers.length + ' ' + name.toLowerCase() + 's' : oneRun ? name : name + ' de la repetición ' + numbers[0];
  const detail = start ? trackMark(offset) : shared ? formatMeters(row.distance) + ' m cada una' : runDistanceText(row.distance);
  const laps = start ? '' : completedLaps(row, shared);
  return { title, lines: laps ? [detail, laps] : [detail] };
}

// The map shows a single repetition by default. Only the overview needs numbers.
export function checkpointLabel(stop, row, overview, validTime, compact = false) {
  const start = stop.kind === 'start';
  const numbers = start ? stop.starts : stop.finishes;
  const title = start ? 'Salida' : 'Meta';
  const number = numbers.includes(row.index + 1) ? row.index + 1 : numbers[0];
  const group = numbers.length > 1 ? numbers.length + ' reps.' : 'Rep. ' + number;
  const suffix = overview ? ' · ' + group : '';
  const distance = formatMeters(row.distance) + ' m';
  const target = validTime ? (compact ? '' : distance + ' · ') + formatTime(row.seconds) : distance;
  return { title: title + suffix, lines: start ? [] : [target] };
}

export function finishCue(distance, length) {
  const remainder = mod(distance, length);
  const laps = Math.floor(distance / length);
  if (!laps) return 'Termina ' + formatMeters(length - distance) + ' m antes de completar la vuelta.';
  if (!remainder) return formatTrackDistance(distance, length) + '. Termina donde saliste.';
  if (remainder > length / 2) {
    return formatTrackDistance(distance, length) + '. Detente ' + formatMeters(length - remainder) + ' m antes de volver a tu salida.';
  }
  return 'Da ' + (laps === 1 ? '1 vuelta' : laps + ' vueltas') + ' y corre ' + formatMeters(remainder) + ' m más.';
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

// The runner can move away from the lane. Its anchor always stays on the measured point.
export function layoutStart(anchor, normal, width, height, labelWidth, protectedAreas = []) {
  const labelHeight = 36;
  const inset = labelHeight / 2;
  let best;
  let bestCost = Infinity;
  // Prefer the outside of the track. On a phone, the infield often has more room.
  for (const side of [1, -1]) {
    for (const turn of [0, -.4, .4, -.8, .8]) {
      const dx = side * (normal.x * Math.cos(turn) - normal.y * Math.sin(turn));
      const dy = side * (normal.y * Math.cos(turn) + normal.x * Math.sin(turn));
      for (const distance of [44, 56, 72]) {
        const icon = { x: anchor.x + dx * distance, y: anchor.y + dy * distance };
        // At either end of a bend, text can extend to either side of the runner.
        for (const iconLeft of Math.abs(dy) > .7 ? [true, false] : [dx >= 0]) {
          const box = {
            x: icon.x - (iconLeft ? inset : labelWidth - inset), y: icon.y - inset,
            width: labelWidth, height: labelHeight,
          };
          if (box.x < 6 || box.x + labelWidth > width - 6 || box.y < 6 || box.y + labelHeight > height - 6) continue;
          const cover = protectedAreas.reduce((sum, area) => sum + overlap(box, area), 0);
          const cost = cover * 10 + (side === 1 ? 0 : 32) + Math.abs(turn) * 50 + distance + (iconLeft === (dx >= 0) ? 0 : 6);
          if (cost < bestCost) {
            bestCost = cost;
            best = { ...box, icon, iconLeft };
          }
        }
      }
    }
  }
  if (best) return best;
  // Keep the label usable even in an unusually narrow embedded view.
  const iconLeft = anchor.x < width / 2;
  const x = Math.max(6, Math.min(width - labelWidth - 6, anchor.x - labelWidth / 2));
  const y = anchor.y > height / 2 ? anchor.y - 64 : anchor.y + 28;
  return { x, y, width: labelWidth, height: labelHeight, iconLeft,
    icon: { x: x + (iconLeft ? inset : labelWidth - inset), y: y + inset } };
}

export function layoutLabels(items, width, height, blockers = [], trackAreas = [], centered = false, top = 53) {
  const margin = 8;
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
