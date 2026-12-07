import test from 'node:test';
import assert from 'node:assert/strict';
import { LAP_LENGTHS, buildDistanceSession, DEFAULT_PLAN } from '../core.js';

const plan = { ...DEFAULT_PLAN, lane: 1, recovery: { mode: 'fixed', distance: 150 } };

test('four vueltas of 200 m total 800 m with each start and finish on the selected lane', () => {
  const result = buildDistanceSession(plan, 200, 4);
  assert.equal(result.workDistance, 800);
  assert.deepEqual(result.rows.map(row => row.start), [0, 200, 43, 243]);
  assert.deepEqual(result.rows.map(row => row.finish), [200, 43, 243, 86]);
  assert.equal(result.recoveryDistance, 0);
});

test('changing distance preserves the requested vueltas and the saved workout', () => {
  const original = structuredClone(plan);
  for (const distance of [100, 200, 800, 1000.1]) {
    const result = buildDistanceSession(plan, distance, 4);
    assert.equal(result.rows.length, 4);
    assert.equal(result.workDistance, distance * 4);
  }
  assert.deepEqual(plan, original);
});

test('vueltas follow lane length, displaced starts and either direction', () => {
  const wrap = (value, length) => (value % length + length) % length;
  for (const [lane, length] of LAP_LENGTHS.entries()) for (const direction of [1, -1]) {
    const result = buildDistanceSession({ ...plan, lane, direction, start: 69.4 }, 200, 4);
    for (const [index, row] of result.rows.entries()) {
      assert.ok(Math.abs(row.start - wrap(69.4 + direction * index * 200, length)) < 1e-7);
      assert.ok(Math.abs(row.finish - wrap(69.4 + direction * (index + 1) * 200, length)) < 1e-7);
    }
  }
});

test('distance calculator rejects incomplete counts and supports its visible limits', () => {
  assert.equal(buildDistanceSession(plan, 10000, 50).workDistance, 500000);
  for (const count of [0, -1, 51, NaN, Infinity, 1.5]) assert.throws(() => buildDistanceSession(plan, 200, count));
  for (const distance of [0, 10001, NaN]) assert.throws(() => buildDistanceSession(plan, distance, 4));
});
