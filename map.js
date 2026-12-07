import { mod } from './core.js';

export const MAP_WIDTH = 1148;
export const MAP_HEIGHT = 1393;

// Regular, rotated ellipses make the schematic easy to read. Pixel arc length
// is a visual estimate; it is not a ground survey or a georeferenced measurement.
function makeTrace(lane) {
  const radiusX = 330 + lane * 9;
  const radiusY = 560 + lane * 9;
  const rotation = 7 * Math.PI / 180;
  const points = Array.from({ length: 720 }, (_, index) => {
    const angle = Math.PI / 2 - index / 720 * 2 * Math.PI;
    const x = radiusX * Math.cos(angle);
    const y = radiusY * Math.sin(angle);
    return { x: 570 + x * Math.cos(rotation) - y * Math.sin(rotation),
      y: 690 + x * Math.sin(rotation) + y * Math.cos(rotation) };
  });
  points.push({ ...points[0] });
  const cumulative = [0];
  for (let index = 1; index < points.length; index++) {
    cumulative.push(cumulative[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y));
  }
  return { points, cumulative, total: cumulative.at(-1) };
}

export const TRACES = [0, 1, 2].map(makeTrace);
const usualStart = { x: 873, y: 287 };
export const defaultAnchors = (lane = 0) => [{ distance: 0, fraction: nearestFraction(TRACES[lane], usualStart).fraction, measured: false }];
export const defaultCalibration = () => [0, 1, 2].map(defaultAnchors);

export function upgradeDefaultAnchors(anchors, lane) {
  // Only replace the original unmeasured default. Preserve all user measurements.
  return anchors.length === 1 && !anchors[0].measured && anchors[0].fraction === 0
    ? defaultAnchors(lane) : anchors;
}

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
