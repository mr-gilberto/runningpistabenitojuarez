export function advancePlayback(distance, elapsedSeconds, total, view) {
  const speed = view === 'km' ? 200 : total / Math.max(4, Math.min(20, total / 200));
  return Math.min(total, distance + Math.max(0, Math.min(elapsedSeconds, 0.25)) * speed);
}
