import { mod } from './core.js';

export const MAP_WIDTH = 1148;
export const MAP_HEIGHT = 1393;

// Hand-traced from the supplied photograph. Pixel arc length is only an initial
// visual estimate; it is not a ground survey or a georeferenced measurement.
const outline = [
  [550, 1205], [705, 1178], [819, 1079], [870, 917], [900, 703],
  [921, 498], [904, 351], [847, 247], [746, 170], [633, 134],
  [522, 143], [422, 204], [344, 307], [289, 448], [255, 624],
  [229, 809], [230, 976], [269, 1083], [350, 1162], [451, 1200],
];

function makeTrace(lane) {
  const samples = [];
  for (let index = 0; index < outline.length; index++) {
    const p0 = outline[(index + outline.length - 1) % outline.length];
    const p1 = outline[index];
    const p2 = outline[(index + 1) % outline.length];
    const p3 = outline[(index + 2) % outline.length];
    for (let step = 0; step < 24; step++) {
      const t = step / 24;
      const coordinate = axis => 0.5 * (
        2 * p1[axis] + (-p0[axis] + p2[axis]) * t
        + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t
        + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t * t * t
      );
      samples.push({ x: coordinate(0), y: coordinate(1) });
    }
  }
  const points = samples.map((point, index) => {
    const before = samples[(index + samples.length - 1) % samples.length];
    const after = samples[(index + 1) % samples.length];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const norm = Math.hypot(dx, dy);
    return { x: point.x - dy / norm * lane * 9, y: point.y + dx / norm * lane * 9 };
  });
  points.push({ ...points[0] });
  const cumulative = [0];
  for (let index = 1; index < points.length; index++) {
    cumulative.push(cumulative[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y));
  }
  return { points, cumulative, total: cumulative.at(-1) };
}

export const TRACES = [0, 1, 2].map(makeTrace);
export const defaultAnchors = () => [{ distance: 0, fraction: 0, measured: false }];
export const defaultCalibration = () => [defaultAnchors(), defaultAnchors(), defaultAnchors()];

export function validateAnchors(raw, length) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 40) throw new Error('Referencias de mapa no válidas.');
  const anchors = raw.map(anchor => {
    if (!anchor || typeof anchor.distance !== 'number' || !Number.isFinite(anchor.distance)
      || anchor.distance < 0 || anchor.distance >= length
      || typeof anchor.fraction !== 'number' || !Number.isFinite(anchor.fraction)
      || anchor.fraction < 0 || anchor.fraction >= 1) throw new Error('Referencia fuera de la pista.');
    return { distance: anchor.distance, fraction: anchor.fraction, measured: anchor.measured === true };
  }).sort((a, b) => a.distance - b.distance);
  if (anchors[0].distance !== 0) throw new Error('Primero registra el punto 0.');
  let previousDistance = 0;
  let previousFraction = 0;
  for (const anchor of anchors.slice(1)) {
    const relative = mod(anchor.fraction - anchors[0].fraction, 1);
    if (anchor.distance <= previousDistance || relative <= previousFraction + 0.00001) {
      throw new Error('Las referencias deben seguir el orden de los metros en sentido antihorario.');
    }
    previousDistance = anchor.distance;
    previousFraction = relative;
  }
  return anchors;
}

function calibrationIntervals(anchors, length) {
  const origin = anchors[0].fraction;
  const pairs = anchors.map(anchor => ({ distance: anchor.distance, fraction: mod(anchor.fraction - origin, 1) }));
  pairs.push({ distance: length, fraction: 1 });
  return { origin, pairs };
}

export function fractionAtDistance(distance, length, anchors) {
  const station = mod(distance, length);
  const { origin, pairs } = calibrationIntervals(anchors, length);
  const upper = pairs.findIndex(pair => pair.distance > station);
  const a = pairs[upper - 1];
  const b = pairs[upper];
  const portion = (station - a.distance) / (b.distance - a.distance);
  return mod(origin + a.fraction + portion * (b.fraction - a.fraction), 1);
}

export function distanceAtFraction(fraction, length, anchors) {
  const { origin, pairs } = calibrationIntervals(anchors, length);
  const relative = mod(fraction - origin, 1);
  const upper = pairs.findIndex(pair => pair.fraction > relative);
  const a = pairs[upper - 1];
  const b = pairs[upper];
  return mod(a.distance + (relative - a.fraction) / (b.fraction - a.fraction) * (b.distance - a.distance), length);
}

export function pointAtFraction(trace, fraction) {
  const distance = mod(fraction, 1) * trace.total;
  let low = 0;
  let high = trace.cumulative.length - 1;
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2);
    if (trace.cumulative[middle] <= distance) low = middle;
    else high = middle;
  }
  const a = trace.points[low];
  const b = trace.points[low + 1];
  const portion = (distance - trace.cumulative[low]) / (trace.cumulative[low + 1] - trace.cumulative[low]);
  return { x: a.x + portion * (b.x - a.x), y: a.y + portion * (b.y - a.y) };
}

export function nearestFraction(trace, point) {
  let nearest = { fraction: 0, distance: Infinity };
  for (let index = 0; index < trace.points.length - 1; index++) {
    const a = trace.points[index];
    const b = trace.points[index + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const portion = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)));
    const distance = Math.hypot(point.x - a.x - portion * dx, point.y - a.y - portion * dy);
    if (distance < nearest.distance) nearest = {
      distance, fraction: mod((trace.cumulative[index] + portion * Math.hypot(dx, dy)) / trace.total, 1),
    };
  }
  return nearest;
}

export function pointAtDistance(lane, station, length, anchors) {
  return pointAtFraction(TRACES[lane], fractionAtDistance(station, length, anchors));
}

export function routePath(lane, start, distance, direction, length, anchors) {
  const steps = Math.max(80, Math.ceil(distance / 2));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const point = pointAtDistance(lane, start + direction * distance * index / steps, length, anchors);
    return (index ? 'L' : 'M') + point.x.toFixed(2) + ',' + point.y.toFixed(2);
  }).join(' ');
}
