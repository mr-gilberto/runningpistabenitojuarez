import { mod } from './core.js';

export function advancePlayback(distance, elapsedSeconds, total, view, walkDistance = 0, count = 1) {
  const elapsed = Math.max(0, Math.min(elapsedSeconds, 0.25));
  const runDistance = total - walkDistance;
  const runSeconds = Math.max(1, Math.max(4, Math.min(20, runDistance * count / 200)) / count);
  // Give even a short approach time to be visible before the run starts.
  if (distance < walkDistance - 1e-8) return Math.min(walkDistance, distance + elapsed * walkDistance / Math.min(2, runSeconds / 2));
  const speed = view === 'km' ? 200 : runDistance / runSeconds;
  return Math.min(total, distance + elapsed * speed);
}

function currentLap(session, distance) {
  // A shared boundary belongs to the next lap, including its approach on foot.
  return session.rows.findLast(row => row.travelBefore <= distance + 1e-8);
}

export function advanceCalculatorPlayback(session, distance, elapsedSeconds) {
  const row = currentLap(session, distance);
  const local = advancePlayback(distance - row.travelBefore, elapsedSeconds, row.walkDistance + row.distance,
    'calculator', row.walkDistance, session.rows.length);
  const total = session.workDistance + (session.walk?.distance ?? 0);
  return row.travelBefore + local >= total - 1e-8 ? total : row.travelBefore + local;
}

export function calculatorPosition(session, distance) {
  const row = currentLap(session, distance);
  const local = Math.max(0, distance - row.travelBefore);
  const walking = local < row.walkDistance - 1e-8;
  const lapDistance = Math.max(0, Math.min(row.distance, local - row.walkDistance));
  return {
    row, walking, lapDistance,
    walked: Math.min(row.walkDistance, local),
    runDistance: row.index * row.distance + lapDistance,
    station: walking ? mod(row.origin + row.walkDirection * local, session.length)
      : mod(row.start + lapDistance, session.length),
  };
}
