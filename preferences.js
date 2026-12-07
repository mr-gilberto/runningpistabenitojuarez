export const QUICK_DISTANCES = [100, 200, 300, 400, 600, 800, 1000];

const validDistance = value => typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 10000;

export function readPreferences(raw, fallbackDistance = 100) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const distance = validDistance(data.distance) ? data.distance : validDistance(fallbackDistance) ? fallbackDistance : 100;
  const recent = Array.isArray(data.customDistances) ? data.customDistances.slice(0, 20) : [];
  return {
    distance,
    distanceCount: Number.isInteger(data.distanceCount) && data.distanceCount >= 1 && data.distanceCount <= 50 ? data.distanceCount : 1,
    view: data.view === 'one' ? 'all' : ['distance', 'all', 'km'].includes(data.view) ? data.view : 'all',
    customDistances: [...new Set([distance, ...recent].filter(value => validDistance(value) && !QUICK_DISTANCES.includes(value)))].slice(0, 3),
    showTicks: typeof data.showTicks === 'boolean' ? data.showTicks : true,
    markerFilter: ['finishes', 'starts', 'both'].includes(data.markerFilter) ? data.markerFilter : 'finishes',
    kilometers: [1000, 2000, 3000, 5000, 10000].includes(data.kilometers) ? data.kilometers : 5000,
  };
}
