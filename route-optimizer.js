// One tick is the smallest distance the workout form accepts. Integer positions
// keep shared starts and finishes identical even after many fractional laps.
const ticks = meters => Math.round(meters * 10);

// Compare complete workouts. A cycle describes the walk AFTER each run in a
// repeating pattern. There is never a walk after the last run of the workout.
export function optimizeRoute(length, distance, count, limit = null) {
  const lap = ticks(length);
  const run = ticks(distance);
  const cap = limit === null ? lap / 2 : Math.floor(limit * 10);
  const starts = new Set();
  const marks = new Set();
  // A random finish is on average 1/8 lap from the nearer of two opposite
  // references. Value reusing a start at most that much, less for sprints.
  const startCost = Math.min(lap / 8, run / 4);
  let best;

  function compare(cycle) {
    starts.clear();
    marks.clear();
    let position = 0;
    let total = 0;
    let peak = 0;
    for (let i = 0; i < count; i++) {
      starts.add(position);
      marks.add(position);
      position = (position + run) % lap;
      marks.add(position);
      if (i === count - 1) break;
      const walk = cycle[i % cycle.length];
      total += Math.abs(walk);
      peak = Math.max(peak, Math.abs(walk));
      position = (position + walk + lap) % lap;
    }
    const cost = total + startCost * (starts.size + marks.size / 2);
    if (!best || cost < best.cost || (cost === best.cost &&
      (total < best.total || (total === best.total && peak < best.peak)))) {
      best = { cycle, cost, total, peak, startCount: starts.size };
    }
  }

  compare([0]);
  for (let k = 1; k < count && cap > 0; k++) {
    // Close the cycle at the nearest whole lap. If the runner already
    // returns naturally, longer cycles would only repeat the same marks.
    const gap = Math.round(k * run / lap) * lap - k * run;
    if (!gap) break;
    if (Math.abs(gap) > k * cap) continue;

    // Prefer shared finishes and starts. Leave the correction until the
    // end of the cycle, spreading it back only when the user sets a cap.
    const cycle = Array(k).fill(0);
    let remaining = gap;
    for (let j = k - 1; remaining; j--) {
      cycle[j] = Math.max(-cap, Math.min(cap, remaining));
      remaining -= cycle[j];
    }
    compare(cycle);
    if (k > 1 && Math.abs(gap) > cap) {
      // Equally spaced starts (opposite for k=2). Round cumulative offsets
      // so that a fraction of a tick never accumulates across repeats.
      compare(Array.from({ length: k }, (_, j) =>
        Math.round((j + 1) * gap / k) - Math.round(j * gap / k)));
    }
  }

  return {
    startCount: best.startCount,
    maxWalk: best.peak / 10,
    walks: Array.from({ length: count }, (_, i) => i ? best.cycle[(i - 1) % best.cycle.length] / 10 : 0),
  };
}
