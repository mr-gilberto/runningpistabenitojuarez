import test from 'node:test';
import assert from 'node:assert/strict';
import { findRow, goalSchedule, readTable, referenceGrid, seriesGrid, routeInstruction, selectedValue, tableAnswer, tableQuery, queries, mainTables, extraTables } from '../track-tables.js';

function grid(kind, options = {}) {
  return referenceGrid(readTable({ kind, ...options }));
}

function consecutive({ rows }, first, last, step) {
  const expected = Array.from({ length: (last - first) / step + 1 }, (_, i) => first + i * step);
  assert.deepEqual(rows.map(row => row.n), expected);
}

test('every lap, minute and stopwatch second has its own row', () => {
  const laps = grid('laps');
  consecutive(laps, 1, 10, 1);
  const extended = grid('laps', { at: 28 });
  consecutive(extended, 1, 28, 1);
  assert.deepEqual(extended.rows.at(-1).cells.map(c => c?.text), ['9,800 m', '9,996 m', undefined]);
  assert.deepEqual(extended.rows[16].cells.map(cell => cell.text), ['5,950 m', '6,069 m', '6,188 m']);
  consecutive(grid('duration'), 1, 24, 1);
  consecutive(grid('duration', { pace: 240 }), 1, 16, 1);
  consecutive(grid('duration', { pace: 600 }), 1, 40, 1);
  consecutive(grid('clock'), 88, 210, 1);
  const clock = readTable({ kind: 'clock' });
  for (const text of ['88', '1:28', '128', '1.28']) assert.equal(findRow(clock, text), 88);
});

test('every kilometer through 10 remains visible around an exact search', () => {
  const table = readTable({ kind: 'distance', limit: 10000, step: 1000 });
  assert.equal(findRow(table, '7,5'), 7500);
  const { rows } = grid('distance', { at: 7500, limit: 10000, step: 1000 });
  consecutive({ rows: rows.filter(r => r.n % 1000 === 0) }, 1000, 10000, 1000);
  assert.deepEqual(rows.slice(6, 9).map(r => r.label), ['7', '7.5', '8']);
  assert.equal(rows[6].cells[1].text, '19 vueltas + 217 m');
  assert.deepEqual(rows.filter(r => r.n % 1000).map(r => r.n), [7500]);
  for (const step of [50, 100]) {
    const t = readTable({ kind: 'distance', step });
    consecutive(referenceGrid(t), step, 2000, step);
    assert.equal(findRow(t, '375'), 375);
    assert.equal(referenceGrid(t).headers[0][1], 'm');
  }
});

test('pace rows keep all neighbors and series columns cover every 100 m through 2 km', () => {
  for (const step of [1, 5, 10, 15]) consecutive(grid('pace', { step }), 240, 600, step);
  const pace = readTable({ kind: 'pace' });
  assert.equal(findRow(pace, '437'), 277);
  const rows = grid('pace', { at: 277 }).rows;
  const i = rows.findIndex(r => r.n === 277);
  assert.deepEqual(rows.slice(i - 1, i + 2).map(r => r.label), ['4:35', '4:37', '4:40']);
  assert.equal(rows[i].cells[1].text, '1:38.9');
  assert.deepEqual([100, 500, 900, 1300, 1700].flatMap(start => grid('series', { start }).rows[0].cells.map(c => c.input.distance)),
    Array.from({ length: 20 }, (_, i) => (i + 1) * 100));
});

test('finish times support hours and every distance accepts an exact target', () => {
  for (const goal of [0.1, 0.4, 0.8, 1, 1.5, 2, 3, 4, 5, 10]) {
    const table = readTable({ kind: 'goal', goal });
    const { rows } = referenceGrid(table);
    const step = goal < 1 ? 1 : goal <= 3 ? 5 : 15;
    consecutive({ rows }, rows[0].n, rows.at(-1).n, step);
    for (const row of rows) assert.equal(findRow(table, row.label), row.n);
  }
  const ten = grid('goal', { goal: 10, at: 3901 }).rows.find(row => row.n === 3901);
  assert.equal(ten.label, '1:05:01');
  assert.equal(ten.cells[0].input.meters, 10000);
});

test('only valid, active settings survive links and storage', () => {
  assert.equal(readTable({ kind: 'invalid' }), null);
  assert.deepEqual(readTable({ kind: 'laps', lane: 9, at: 1.5, step: 1, goal: 10, pace: 240 }),
    { view: 'tables', kind: 'laps', lane: 0 });
  assert.deepEqual(readTable({ kind: 'duration', pace: 0, at: 999 }),
    { view: 'tables', kind: 'duration', lane: 0, pace: 360 });
  assert.equal(findRow(readTable({ kind: 'pace' }), '4:65'), null);
  assert.equal(findRow(readTable({ kind: 'laps' }), '101'), null);
});

test('all generated references stay within 10 km and 4:00–10:00 per km', () => {
  for (const kind of ['clock', 'duration', 'distance', 'laps', 'series', 'pace', 'goal']) {
    const { rows } = grid(kind, { goal: 10, at: 15000, pace: 210 });
    for (const { cells } of rows) {
      for (const cell of cells.filter(Boolean)) {
        const { pace, meters, distance, laps, lane } = cell.input;
        if (pace) assert.ok(pace >= 240 && pace <= 600);
        assert.ok((meters ?? distance ?? laps * [350, 357, 364][lane]) <= 10000);
      }
    }
  }
  assert.equal(findRow(readTable({ kind: 'distance', step: 1000, limit: 10000 }), '11'), null);
  assert.equal(findRow(readTable({ kind: 'pace' }), '3:30'), null);
});

test('the track breakdown follows the lane and selected distance, including partial laps', () => {
  for (const kind of ['pace', 'clock', 'goal']) {
    const result = grid(kind, { lane: 1, goal: 7 });
    assert.match(result.summary, /19 vueltas \+ 217 m/);
    if (kind !== 'goal') assert.equal(result.headers[2][1], '19 vueltas + 217 m');
    assert.equal(result.rows[0].cells[1].input.meters, 7000);
  }
  assert.equal(grid('series', { lane: 1, start: 100 }).headers[4][1], '1 vuelta + 43 m');
});

test('a 20 minute 5 km goal shows the running clock and the final 100 m on the inside lane', () => {
  const table = readTable({ kind: 'goal', lane: 0, goal: 5, at: 1200 });
  const plan = goalSchedule(table);
  assert.equal(plan.route, '14 vueltas de 350 m y 100 m más');
  assert.equal(plan.kilometer, '4 min');
  assert.equal(plan.lap, '1 min 24 s');
  assert.equal(plan.rows.length, 15);
  assert.deepEqual(plan.rows.slice(0, 2), [
    { label: 'Vuelta 1', distance: '350 m', time: '1 min 24 s' },
    { label: 'Vuelta 2', distance: '700 m', time: '2 min 48 s' },
  ]);
  assert.deepEqual(plan.rows.at(-1), { label: 'Últimos 100 m', distance: '5,000 m', time: '20 min' });
  assert.deepEqual(plan.input, referenceGrid(table).rows[0].cells[0].input);
});

test('a goal keeps its total when switching lanes and never adds a zero distance finish', () => {
  const table = readTable({ kind: 'goal', goal: 7, at: 2101 });
  const inside = goalSchedule(table);
  assert.equal(inside.rows.length, 20);
  assert.equal(inside.route, '20 vueltas de 350 m');
  assert.equal(inside.rows.at(-1).label, 'Vuelta 20');
  const middle = goalSchedule({ ...table, lane: 1 });
  assert.equal(middle.rows.at(-1).label, 'Últimos 217 m');
  assert.equal(middle.rows.at(-1).time, '35 min 1 s');
  assert.equal(middle.total, inside.total);
  assert.equal(middle.total, middle.rows.at(-1).time);
  assert.notEqual(inside.lap, middle.lap);
});

test('series tables share training presets and include the lane and optional custom repetition', () => {
  const all = [100, 150, 200, 300, 350, 400, 500, 600, 800, 1000, 1200, 1600, 2000, 2500, 3000, 4000];
  const distances = grid('distance', { group: 'Todas' });
  assert.deepEqual(distances.rows.map(r => r.n), all);
  assert.deepEqual(distances.rows[5].cells[1].input, { lane: 1, distance: 400 });
  const list = seriesGrid(readTable({ kind: 'series', start: 425, at: 360 }));
  assert.deepEqual(list.rows.map(r => r.n), all.toSpliced(6, 0, 425));
  assert.deepEqual(list.rows[5].cells.map(c => c.text), ['1 vuelta + 50 m', '2 min 24 s']);
  assert.equal(list.rows[0].cells[0].text, '100 m');
  assert.equal(routeInstruction(400, 1), 'Da una vuelta y corre 43 m más.');
  assert.equal(routeInstruction(714, 1), 'Da 2 vueltas. Terminas donde saliste.');
  for (const group of ['Base', '10K', '21K', '42K']) {
    assert.deepEqual(grid('distance', { group }).rows.map(row => row.n), all);
    const saved = readTable({ kind: 'series', group, start: 400 });
    assert.deepEqual(seriesGrid(saved).rows.map(row => row.n), all);
  }
});

test('custom distance rows preserve the interval, exact search and partial final segment', () => {
  const { rows } = grid('distance', { step: 275, limit: 1200, at: 400 });
  assert.deepEqual(rows.map(r => r.n), [275, 400, 550, 825, 1100, 1200]);
  assert.deepEqual(rows.at(-1).cells[0].input, { lane: 0, meters: 1200 });
  const defaults = grid('distance');
  consecutive(defaults, 100, 2000, 100);
  const custom = grid('series', { compare: true, step: 7, start: 425, spacing: 150, at: 310 });
  assert.deepEqual(custom.rows[0].cells.map(c => c.input.distance), [425, 575, 725, 875]);
  assert.ok(custom.rows.some(r => r.n === 310));
  assert.equal(grid('series', { start: 4000 }).rows[0].cells.length, 1);
});

test('a short goal inside a lap stops at the actual finish', () => {
  const plan = goalSchedule(readTable({ kind: 'goal', goal: 0.2, at: 70, lane: 2 }));
  assert.equal(plan.lap, '');
  assert.deepEqual(plan.rows, [{ label: 'Meta', distance: '200 m', time: '1 min 10 s' }]);
});

test('two primary tables and three extra questions cover all saved calculations', () => {
  assert.deepEqual(mainTables.map(item => item.id), ['distance', 'pace']);
  assert.deepEqual(mainTables[0].modes.map(item => item.id), ['distance', 'intervals']);
  assert.deepEqual(mainTables[1].modes.map(item => item.id), ['pace', 'clock', 'series', 'compare']);
  assert.deepEqual(extraTables.map(item => item.id), ['laps', 'duration', 'goal']);
});

test('each calculation reopens the matching table and has a usable initial row', () => {
  assert.equal(queries.length, 9);
  for (const { id, kind } of queries) {
    const table = readTable({ kind: kind ?? id, step: 7, group: id === 'distance' ? 'Todas' : undefined, compare: id === 'compare' });
    assert.equal(tableQuery(table).id, id);
    const grid = id === 'series' ? seriesGrid(table) : referenceGrid(table);
    const row = grid.rows.find(row => row.n === selectedValue(table));
    assert.ok(row?.cells[0].input, id);
  }
});

test('a fixed repetition has a different finish in each lane, including a custom distance and whole laps', () => {
  for (const [at, expected] of [[400, [50, 43, 36]], [425, [75, 68, 61]]]) {
    const table = readTable({ kind: 'distance', group: 'Todas', at });
    const row = referenceGrid(table).rows.find(item => item.n === at);
    for (const [lane, cell] of row.cells.entries()) {
      assert.equal(cell.text, '1 vuelta + ' + expected[lane] + ' m');
      assert.equal(tableAnswer(table, cell.input).detail, 'Da una vuelta y corre ' + expected[lane] + ' m más.');
      assert.equal(cell.input.distance, at);
    }
  }
  assert.equal(tableAnswer({ kind: 'distance' }, { lane: 1, meters: 714 }).detail, 'Da 2 vueltas. Terminas donde saliste.');
  assert.equal(tableAnswer({ kind: 'distance' }, { lane: 1, meters: 200 }).detail, 'Corre 200 m sin completar una vuelta.');
});

test('the selected column determines both the repetition time and the finish', () => {
  const table = readTable({ kind: 'series', compare: true, start: 200, at: 300, lane: 1 });
  const cell = referenceGrid(table).rows.find(row => row.n === 300).cells[2];
  assert.deepEqual(tableAnswer(table, cell.input), { title: '1 min 47.1 s por vuelta', series: '400 m en 2 min', detail: 'Da una vuelta y corre 43 m más.' });
});

test('time, laps and pace each show the answer for the selected lane', () => {
  for (const [kind, at, title] of [
    ['laps', 3, 'Recorriste 1,071 m'], ['duration', 10, 'En 10 min recorrerás unos 1,667 m'],
    ['pace', 300, '1 min 47.1 s por vuelta'], ['clock', 120, '5 min 36.1 s por kilómetro'],
  ]) {
    const table = readTable({ kind, at, lane: 1 });
    const cell = referenceGrid(table).rows.find(row => row.n === at).cells[1];
    assert.equal(tableAnswer(table, cell.input).title, title);
  }
});

test('the time per lap changes by lane while the time for the full series stays fixed', () => {
  const table = readTable({ kind: 'pace', goal: 0.8, at: 300 });
  const row = referenceGrid(table).rows.find(item => item.n === 300);
  const answers = row.cells.map(cell => tableAnswer(table, cell.input));
  assert.deepEqual(answers.map(item => item.title), ['1 min 45 s por vuelta', '1 min 47.1 s por vuelta', '1 min 49.2 s por vuelta']);
  assert.ok(answers.every(item => item.series === '800 m en 4 min'));
  assert.equal(answers[1].detail, 'Da 2 vueltas y corre 86 m más.');
});

test('a measured lap gives the pace and time for the selected distance', () => {
  const table = readTable({ kind: 'clock', goal: 0.8, at: 105 });
  const row = referenceGrid(table).rows.find(item => item.n === 105);
  const answer = tableAnswer(table, row.cells[0].input);
  assert.equal(answer.title, '5 min por kilómetro');
  assert.equal(answer.series, '800 m en 4 min');
});
