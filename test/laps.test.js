import test from 'node:test';
import assert from 'node:assert/strict';
import { LAP_LENGTHS, lapCountOptions, distanceWithLaps, buildSession, DEFAULT_PLAN } from '../core.js';

test('plus and minus add exactly one complete lap in the chosen lane', () => {
  for (const length of LAP_LENGTHS) {
    for (const distance of [100, 400, 800, 1000, 1000.1]) {
      const original = lapCountOptions(distance, length);
      const increased = distanceWithLaps(distance, length, original.laps + 1);
      assert.ok(Math.abs(increased - distance - length) < 1e-7);
      assert.ok(Math.abs(distanceWithLaps(increased, length, original.laps) - distance) < 1e-7);
      assert.ok(Math.abs(lapCountOptions(increased, length).remainder - original.remainder) < 1e-7);
    }
  }
});

test('the middle lane keeps the 286 m remainder when adding a lap to 1000 m', () => {
  assert.deepEqual(lapCountOptions(1000, 357), { laps: 2, remainder: 286, min: 0, max: 27 });
  assert.equal(distanceWithLaps(1000, 357, 3), 1357);
  assert.equal(distanceWithLaps(1357, 357, 2), 1000);
});

test('lap limits prevent zero total distance and totals above 10 km', () => {
  for (const length of LAP_LENGTHS) {
    assert.equal(lapCountOptions(length, length).min, 1);
    assert.equal(lapCountOptions(100, length).min, 0);
    assert.throws(() => distanceWithLaps(length, length, 0));
    const limits = lapCountOptions(10000, length);
    assert.equal(distanceWithLaps(10000, length, limits.max), 10000);
    for (const count of [-1, NaN, Infinity, 1.5, limits.max + 1]) assert.throws(() => distanceWithLaps(10000, length, count));
  }
});

test('adding a complete lap preserves the mapped finish after moving the start or reversing', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) for (const direction of [1, -1]) {
    const plan = { ...DEFAULT_PLAN, lane, direction, start: 69.4, blocks: [{ count: 1, distance: 1000 }] };
    const before = buildSession(plan).rows[0];
    const distance = distanceWithLaps(1000, length, lapCountOptions(1000, length).laps + 1);
    const after = buildSession({ ...plan, blocks: [{ count: 1, distance }] }).rows[0];
    assert.ok(Math.abs(before.finish - after.finish) < 1e-7);
    assert.equal(after.laps, before.laps + 1);
  }
});
