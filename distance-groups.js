// The shortcuts change only the buttons, never the session.
export const allSeries = [
  100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1600, 2000, 2500, 3000, 4000,
];

export function seriesPresets(length, custom) {
  return [...new Set([...allSeries, length, custom].filter(Boolean))].sort((a, b) => a - b);
}
