// Quiero Run reference sheets. Preserve the printed paces separately from the
// stopwatch targets: the two columns use different rounding in some rows.
const INTERVALS = [200, 300, 400, 500, 600, 800, 1000, 1200, 1600, 2000];

function intervals(entries) {
  return entries.map(([seconds, pace], i) => ({ distance: INTERVALS[i], seconds, pace }));
}

export const PACE_TABLES = [
  {
    key: '52-53', time: '52–53 min', pace: '5:15',
    intervals: intervals([
      [48, '4:00'], [74, '4:06'], [100, '4:10'], [130, '4:20'], [160, '4:26'],
      [220, '4:35'], [285, '4:45'], [347, '4:49'], [470, '4:53'], [595, '4:57'],
    ]),
    zones: [
      { name: 'Ritmo medio', fc: 4, range: '5:35–5:45' },
      { name: 'Ritmo de distancia', fc: 3, range: '5:50–6:00' },
      { name: 'Ritmo cómodo', fc: 2, range: '6:00–6:15' },
    ],
  },
  {
    key: '40', time: '40 min', pace: '4:00',
    intervals: intervals([
      [36, '3:00'], [55, '3:03'], [79, '3:17'], [100, '3:20'], [121, '3:23'],
      [170, '3:33'], [215, '3:35'], [263, '3:39–3:44'], [355, '3:43'], [455, '3:47'],
    ]),
    zones: [
      { name: 'Ritmo medio', fc: 4, range: '4:15–4:20' },
      { name: 'Ritmo de distancia', fc: 3, range: '4:35–4:45' },
      { name: 'Ritmo cómodo', fc: 3, range: '4:45–5:00' },
    ],
  },
];
