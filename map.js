import { LAP_LENGTHS, mod } from './core.js';

export const MAP_WIDTH = 1148;
export const MAP_HEIGHT = 1393;
export const MAP_SCALE = 8.4; // SVG units per metre.
const radians = degrees => degrees * Math.PI / 180;

// The reference has two long parallel straights joined by round bends.
// Pixel arc length is a visual estimate; it is not a ground survey or a
// georeferenced measurement. Measured lap lengths remain in core.js.
// Fit the two rims together. Solve 2S + 2πR = L for each measured lane.
const straight = 47.25;
const radii = LAP_LENGTHS.map(length => (length - 2 * straight) / (2 * Math.PI));
const laneWidth = radii[1] - radii[0];
export const TRACK_METERS = {
  straight, radii, laneWidth, outerRadius: 44.3, rotationDegrees: 10.1,
  innerRadius: radii[0] - laneWidth / 2,
};
export const TRACK_SHAPE = {
  centerX: 558, centerY: 663, straight: straight * MAP_SCALE, rotation: radians(TRACK_METERS.rotationDegrees),
};
const laneRadius = lane => radii[lane] * MAP_SCALE;

function fromCenter(x, y, angle) {
  return { x: TRACK_SHAPE.centerX + x * Math.cos(angle) - y * Math.sin(angle),
    y: TRACK_SHAPE.centerY + x * Math.sin(angle) + y * Math.cos(angle) };
}

function makeTrace(lane) {
  const radius = laneRadius(lane);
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

export const TRACES = LAP_LENGTHS.map((_, lane) => makeTrace(lane));
// Each corner is the tangent between a straight and a bend, in running order.
const cornerFractions = TRACES.map((trace, lane) => [[1, -1], [-1, -1], [-1, 1], [1, 1]].map(([x, y]) => {
  const corner = fromCenter(x * laneRadius(lane), y * TRACK_SHAPE.straight / 2, TRACK_SHAPE.rotation);
  return nearestFraction(trace, corner).fraction;
}));
export const DEFAULT_CORNER = 1; // Upper left, where the bend meets the left straight.
export const defaultAnchors = (lane = 0) => [{ distance: 0, fraction: cornerFractions[lane][DEFAULT_CORNER], measured: false }];
export const defaultCalibration = () => [0, 1, 2].map(defaultAnchors);
const ellipseDefaultFractions = [0.4034807687498705, 0.4023491333384299, 0.4012387348426536];
const bendDefaultFractions = [0.3994449334216732, 0.3987715572167465, 0.3980419606553658];
const previousLeftFractions = [0.6811189204419521, 0.682400231156568, 0.6836347430219194];

export function upgradeDefaultAnchors(anchors, lane) {
  // Only replace the original unmeasured default. Preserve all user measurements.
  return anchors.length === 1 && !anchors[0].measured
    && [0, ellipseDefaultFractions[lane], bendDefaultFractions[lane], 1 - previousLeftFractions[lane],
      previousLeftFractions[lane], cornerFractions[lane][0]].some(value => Math.abs(anchors[0].fraction - value) < 1e-8)
    ? defaultAnchors(lane) : anchors;
}

export function upgradeOffsetStart(anchors, lane, start) {
  const left = previousLeftFractions[lane];
  if (anchors.length !== 1 || anchors[0].measured || Math.abs(anchors[0].fraction - left) >= 1e-8) {
    return { anchors, start };
  }
  // Keep the chosen corner on the new outline. Free offsets stay in metres.
  const length = LAP_LENGTHS[lane];
  const oldCorners = [1 - left, left, 1.5 - left, left - .5];
  const corner = oldCorners.findIndex(fraction => Math.round(mod(fraction - left, 1) * length * 10) / 10 === start);
  const updated = defaultAnchors(lane);
  return { anchors: updated, start: corner < 0 ? start : cornerStations(lane, length, updated)[corner] };
}

export function cornerStations(lane, length, anchors) {
  return cornerFractions[lane].map(fraction => {
    const distance = distanceAtFraction(fraction, length, anchors);
    return Number(mod(Math.round(distance * 10) / 10, length).toFixed(1));
  });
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

export function mirroredStartOffset(start, length, anchors) {
  // A 180° rotation spans half the drawn path. Calibration can change the meters along that arc.
  if (anchors.length === 1) return length / 2;
  const fraction = fractionAtDistance(start, length, anchors);
  const station = distanceAtFraction(mod(fraction + .5, 1), length, anchors);
  return mod(station - start, length);
}

// The draggable point belongs to the displayed repetition. Translate its
// position back to the first start, keeping all the runs connected. A walk
// may have snapped the runner to the opposite side of a calibrated lane.
export function initialFromRunStart(session, index, station, anchors) {
  const { plan, rows, length } = session;
  // Automatic cycles are measured along the lane. Their starts translate
  // together even when the calibrated drawing is not symmetric.
  if (session.autoRoute) return mod(station - rows[index].start + plan.start, length);
  let reference = index;
  while (reference > 0 && !rows[reference].walkDistance) reference--;
  const base = rows[reference].start;
  const target = mod(station - (rows[index].start - base), length);
  return mod(base - plan.start, length) === 0 ? target
    : mod(target + mirroredStartOffset(target, length, anchors), length);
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

// A dragged start marks a place on the track. Each lane can have a different
// length and calibrated origin, so carry the location across the lane boundary.
export function adjacentStation(lane, start, nextLane, calibration) {
  const point = pointAtDistance(lane, start, LAP_LENGTHS[lane], calibration[lane]);
  const { fraction } = nearestFraction(TRACES[nextLane], point);
  return distanceAtFraction(fraction, LAP_LENGTHS[nextLane], calibration[nextLane]);
}

export function describeTrackPoint(lane, station, length, anchors) {
  const point = pointAtDistance(lane, station, length, anchors);
  const dx = point.x - TRACK_SHAPE.centerX;
  const dy = point.y - TRACK_SHAPE.centerY;
  const rotation = TRACK_SHAPE.rotation;
  const x = dx * Math.cos(rotation) + dy * Math.sin(rotation);
  const y = -dx * Math.sin(rotation) + dy * Math.cos(rotation);
  if (Math.abs(Math.abs(y) - TRACK_SHAPE.straight / 2) <= 1) {
    return 'Esquina ' + (y < 0 ? 'superior' : 'inferior') + (x > 0 ? ' derecha' : ' izquierda');
  }
  if (y < -TRACK_SHAPE.straight / 2 - 1) return 'Curva superior · lado ' + (x >= 0 ? 'derecho' : 'izquierdo');
  if (y > TRACK_SHAPE.straight / 2 + 1) return 'Curva inferior · lado ' + (x >= 0 ? 'derecho' : 'izquierdo');
  return 'Recta ' + (x >= 0 ? 'derecha' : 'izquierda') + (Math.abs(y) < 60 ? ' · a media cancha' : y < 0 ? ' · mitad superior' : ' · mitad inferior');
}

export function routePath(lane, start, distance, direction, length, anchors) {
  // Sample the drawn arc uniformly, even where calibration compresses many metres into a short span.
  const trace = TRACES[lane];
  const from = fractionAtDistance(start, length, anchors);
  const to = fractionAtDistance(start + direction * distance, length, anchors);
  const span = Math.floor(distance / length) + mod(direction * (to - from), 1);
  const steps = Math.max(1, Math.ceil(span * (trace.points.length - 1)));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const point = pointAtFraction(trace, from + direction * span * index / steps);
    return (index ? 'L' : 'M') + point.x.toFixed(2) + ',' + point.y.toFixed(2);
  }).join(' ');
}
