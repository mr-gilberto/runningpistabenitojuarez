import { mod } from './core.js';

export const MAP_WIDTH = 1148;
export const MAP_HEIGHT = 1393;
export const MAP_TURN_DEGREES = -5;
const radians = degrees => degrees * Math.PI / 180;

// The reference has two long parallel straights joined by round bends.
// Pixel arc length is a visual estimate; it is not a ground survey or a
// georeferenced measurement. Measured lap lengths remain in core.js.
export const TRACK_SHAPE = { centerX: 558, centerY: 663, radius: 344, straight: 411, rotation: radians(8.7 + MAP_TURN_DEGREES) };

function fromCenter(x, y, angle) {
  return { x: TRACK_SHAPE.centerX + x * Math.cos(angle) - y * Math.sin(angle),
    y: TRACK_SHAPE.centerY + x * Math.sin(angle) + y * Math.cos(angle) };
}

function makeTrace(lane) {
  const radius = TRACK_SHAPE.radius + lane * 9;
  const straight = TRACK_SHAPE.straight;
  const quarter = Math.PI * radius / 2;
  const total = 2 * straight + 4 * quarter;
  const points = Array.from({ length: 720 }, (_, index) => {
    let distance = index / 720 * total;
    let x; let y; let angle;
    if (distance < quarter) {
      angle = Math.PI / 2 - distance / radius;
      x = radius * Math.cos(angle); y = straight / 2 + radius * Math.sin(angle);
    } else if ((distance -= quarter) < straight) {
      x = radius; y = straight / 2 - distance;
    } else if ((distance -= straight) < 2 * quarter) {
      angle = -distance / radius;
      x = radius * Math.cos(angle); y = -straight / 2 + radius * Math.sin(angle);
    } else if ((distance -= 2 * quarter) < straight) {
      x = -radius; y = -straight / 2 + distance;
    } else {
      distance -= straight;
      angle = Math.PI - distance / radius;
      x = radius * Math.cos(angle); y = straight / 2 + radius * Math.sin(angle);
    }
    return fromCenter(x, y, TRACK_SHAPE.rotation);
  });
  points.push({ ...points[0] });
  const cumulative = [0];
  for (let index = 1; index < points.length; index++) {
    cumulative.push(cumulative[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y));
  }
  return { points, cumulative, total: cumulative.at(-1) };
}

export const TRACES = [0, 1, 2].map(makeTrace);
const usualStart = fromCenter(873 - TRACK_SHAPE.centerX, 287 - TRACK_SHAPE.centerY, radians(MAP_TURN_DEGREES));
export const defaultAnchors = (lane = 0) => [{ distance: 0, fraction: nearestFraction(TRACES[lane], usualStart).fraction, measured: false }];
export const defaultCalibration = () => [0, 1, 2].map(defaultAnchors);
const ellipseDefaultFractions = [0.4034807687498705, 0.4023491333384299, 0.4012387348426536];

export function upgradeDefaultAnchors(anchors, lane) {
  // Only replace the original unmeasured default. Preserve all user measurements.
  return anchors.length === 1 && !anchors[0].measured
    && (anchors[0].fraction === 0 || Math.abs(anchors[0].fraction - ellipseDefaultFractions[lane]) < 1e-8)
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

export function describeTrackPoint(lane, station, length, anchors) {
  const point = pointAtDistance(lane, station, length, anchors);
  const dx = point.x - TRACK_SHAPE.centerX;
  const dy = point.y - TRACK_SHAPE.centerY;
  const rotation = TRACK_SHAPE.rotation;
  const x = dx * Math.cos(rotation) + dy * Math.sin(rotation);
  const y = -dx * Math.sin(rotation) + dy * Math.cos(rotation);
  if (y < -TRACK_SHAPE.straight / 2 - 1) return 'Curva superior · lado ' + (x >= 0 ? 'derecho' : 'izquierdo');
  if (y > TRACK_SHAPE.straight / 2 + 1) return 'Curva inferior · lado ' + (x >= 0 ? 'derecho' : 'izquierdo');
  return 'Recta ' + (x >= 0 ? 'derecha' : 'izquierda') + (Math.abs(y) < 60 ? ' · a media cancha' : y < 0 ? ' · mitad superior de la cancha' : ' · mitad inferior de la cancha');
}

export function routePath(lane, start, distance, direction, length, anchors) {
  const steps = Math.max(80, Math.ceil(distance / 2));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const point = pointAtDistance(lane, start + direction * distance * index / steps, length, anchors);
    return (index ? 'L' : 'M') + point.x.toFixed(2) + ',' + point.y.toFixed(2);
  }).join(' ');
}
