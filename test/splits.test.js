import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, LAP_LENGTHS, buildDistanceSession, formatTime, lapSplits, lookupTarget } from '../core.js';

test('1 km at 3:30 on the inside lane has two laps and a 300 m finish', () => {
  const { rows, length } = buildDistanceSession({ ...DEFAULT_PLAN, lane: 0, target: lookupTarget('pace', '330') }, 1000, 3, true);
  for (const row of rows) {
    assert.deepEqual(lapSplits(row, length), [
      { at: 350, meters: 350, seconds: 73.5, elapsed: 73.5 },
      { at: 700, meters: 350, seconds: 73.5, elapsed: 147 },
      { at: 1000, meters: 300, seconds: 63, elapsed: 210 },
    ]);
  }
});

test('fixed seconds per repetition, short runs, exact laps and fractional finishes in all lanes', () => {
  LAP_LENGTHS.forEach((length, lane) => {
    for (const distance of [1, 200, length, 2 * length, length * 2 + .1, 1000, 10000]) {
      const plan = { ...DEFAULT_PLAN, lane, start: 37, target: lookupTarget('seconds', '210.5') };
      const { rows } = buildDistanceSession(plan, distance, 2);
      const splits = lapSplits(rows[1], length);
      assert.equal(splits.length, Math.ceil(distance / length));
      assert.equal(splits.at(-1).at, distance);
      assert.equal(splits.at(-1).elapsed, 210.5);
      for (const split of splits) {
        assert.ok(split.meters > 0 && split.meters <= length);
        assert.ok(Math.abs(split.elapsed - split.at / distance * 210.5) < 1e-9);
      }
      assert.ok(Math.abs(splits.reduce((sum, part) => sum + part.seconds, 0) - 210.5) < 1e-9);
    }
  });
});

test('the stopwatch does not add up rounded lap times', () => {
  const splits = lapSplits({ distance: 1000, seconds: 210 }, 357);
  assert.deepEqual(splits.map(part => formatTime(part.elapsed)), ['1:15', '2:29.9', '3:30']);
  assert.equal(formatTime(splits.at(-1).seconds), '1:00.1');
});
