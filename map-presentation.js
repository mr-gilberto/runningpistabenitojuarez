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

export function seriesText(values, max = 4) {
  return values.slice(0, max).join(', ') + (values.length > max ? ' +' + (values.length - max) : '');
}

function overlap(a, b) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

export function layoutLabels(items, width, height, blockers = [], trackAreas = []) {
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
    for (const candidate of candidates) {
      const edgeX = Math.max(candidate.x, Math.min(candidate.x + candidate.width, item.x));
      const edgeY = Math.max(candidate.y, Math.min(candidate.y + candidate.height, item.y));
      const collision = [...placed, ...blockers].reduce((total, box) => total + overlap(candidate, box), 0);
      if (collision > .001) continue;
      const trackCover = trackAreas.reduce((total, box) => total + overlap(candidate, box), 0);
      const cost = (edgeX - item.x) ** 2 + (edgeY - item.y) ** 2 + trackCover * 24;
      if (cost < bestCost) { best = candidate; bestCost = cost; }
    }
    if (best) placed.push({ ...item, ...best });
  }
  return placed;
}
