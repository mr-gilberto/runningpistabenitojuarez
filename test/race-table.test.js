import test from 'node:test';
import assert from 'node:assert/strict';
import { predict } from '../vendor/running-formulas/index.js';
import { raceRows, tableOptions } from '../race-table.js';

const values = { distance: 5, time: 1500 };

test('summary lists common races and includes a custom mark, goal and pins once', () => {
  const common = predict('mcmillan', 5, 1500, 10);
  const rows = raceRows(common, values, 'mcmillan', false, tableOptions());
  assert.deepEqual(rows.map(row => row.distance), [1, 3, 5, 10, 15, 21.0975, 42.195]);
  const custom = predict('riegel', 4.5, 1500, 7);
  const options = tableOptions({ pins: [7, 8, 8, 21.0975] });
  const summary = raceRows(custom, { ...values, distance: 4.5 }, 'riegel', false, options);
  assert.deepEqual(summary.map(row => row.distance), [1, 4.5, 5, 7, 8, 10, 21.0975, 42.195]);
  assert.equal(summary[1].time, 1500);
  assert.deepEqual(summary[3], custom.goal);
  assert.deepEqual(raceRows(null, values, 'riegel', false, options), []);
});

test('both step sizes cover every multiple through 160 km and match the selected method', () => {
  for (const [method, detailed] of [['mcmillan', false], ['mcmillan', true], ['daniels', false], ['riegel', false]]) {
    const result = predict(method, 5, 1500, 21.0975, detailed);
    for (const step of [1, 5]) {
      const rows = raceRows(result, values, method, detailed, tableOptions({ step, pins: [2.5] }));
      assert.equal(rows.length, 160 / step);
      rows.forEach((row, index) => assert.equal(row.distance, (index + 1) * step));
      for (const km of [5, 35, 160]) {
        assert.deepEqual(rows[km / step - 1], predict(method, 5, 1500, km, detailed).goal);
      }
    }
  }
});

test('table settings restore user choices and handle legacy defaults and invalid entries', () => {
  assert.deepEqual(tableOptions({ pins: [0.4, 3, 15] }), { step: 0, pins: [3, 15] });
  assert.deepEqual(tableOptions({ step: 1, pins: [0.4, 3, 15] }), { step: 1, pins: [0.4, 3, 15] });
  assert.deepEqual(tableOptions({ step: 5, pins: [37, 90] }), { step: 5, pins: [37, 90] });
  assert.deepEqual(tableOptions({ step: -1, pins: [null, '15', 0, 161, 1, 37] }), { step: 0, pins: [37] });
});
