import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDistanceSession, DEFAULT_PLAN, LAP_LENGTHS } from '../core.js';
import { calculatorPosition } from '../playback.js';

function automatic(count, distance, walkLimit, plan = DEFAULT_PLAN) {
  return buildDistanceSession(plan, distance, count, true, { walkMode: 'auto', walkLimit });
}

const walks = session => session.rows.map(r => r.walkDirection * r.walkDistance);

test('a third start can eliminate four walks without adding a physical landmark', () => {
  const session = automatic(6, 600);
  assert.deepEqual(session.rows.map(r => r.start), [0, 243, 129, 0, 243, 129]);
  assert.deepEqual(session.rows.map(r => r.finish), [243, 129, 15, 243, 129, 15]);
  assert.deepEqual(walks(session), [0, 0, 0, -15, 0, 0]);
  assert.deepEqual(session.autoRoute, { startCount: 3, maxWalk: 15 });
  assert.equal(session.walk.distance, 15);
  const nearest = buildDistanceSession(DEFAULT_PLAN, 600, 6, true, { walkMode: 'nearest' });
  assert.equal(nearest.walk.distance, 322.5);
  const marks = s => new Set(s.rows.flatMap(r => [r.start, r.finish])).size;
  assert.equal(marks(session), marks(nearest));
  const halfway = calculatorPosition(session, 1807.5);
  assert.equal(halfway.walking, true);
  assert.equal(halfway.station, 7.5);
  assert.equal(halfway.runDistance, 1800);
  assert.equal(calculatorPosition(session, 3615).station, 15);
});

test('the full workout determines whether a walk saves enough starts', () => {
  assert.equal(automatic(3, 100).walk, null);
  assert.deepEqual(walks(automatic(6, 100)), [0, 0, 0, 57, 0, 0]);
  assert.deepEqual(walks(automatic(3, 400)), [0, -43, -43]);
  assert.deepEqual(walks(automatic(8, 1000)), [0, 0, 0, 0, 0, -2, 0, 0]);
  assert.deepEqual(automatic(12, 40).autoRoute, { startCount: 9, maxWalk: 3 });
  assert.equal(automatic(1, 600).walk, null);
  assert.equal(buildDistanceSession(DEFAULT_PLAN, 600, 6, false, { walkMode: 'auto' }).walk, null);
});

test('a per-break cap can split a return, use opposite starts or disable all walking', () => {
  assert.deepEqual(walks(automatic(3, 200)), [0, 0, -43]);
  const opposite = automatic(3, 200, 25);
  assert.deepEqual(walks(opposite), [0, -21.5, -21.5]);
  assert.deepEqual(opposite.rows.map(r => r.start), [0, 178.5, 0]);
  assert.deepEqual(walks(automatic(6, 600, 10)), [0, 0, -5, -10, 0, -5]);
  assert.deepEqual(walks(automatic(6, 600, 5)), [0, -5, -5, -5, -5, -5]);
  assert.equal(automatic(6, 600, 0).walk, null);
  assert.throws(() => automatic(6, 600, -1));
});

test('the same workout adapts to the lane and counts only running time', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    const plan = { ...DEFAULT_PLAN, lane, start: length - 0.1 };
    const session = automatic(3, 400, null, plan);
    assert.equal(session.autoRoute.startCount, 1);
    assert.equal(session.autoRoute.maxWalk, 400 - length);
    assert.equal(session.targetSeconds, 360);
    assert.equal(session.workDistance, 1200);
    assert.equal(automatic(50, length, null, plan).walk, null);
    assert.deepEqual(automatic(50, length / 2, null, plan).autoRoute, { startCount: 2, maxWalk: 0 });
  }
});

test('fractional runs keep every start connected and honor the cap across the lane boundary', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    const lap = length * 10;
    const plan = { ...DEFAULT_PLAN, lane, start: length - 0.1 };
    for (const distance of [1, 25.2, 99.9, 178.5, 400.1, 600.5, 9999.9, 10000]) {
      for (const cap of [0, 1, 15, 65, null]) {
        const session = automatic(50, distance, cap, plan);
        const starts = new Set();
        let position = lap - 1;
        let walked = 0;
        for (const row of session.rows) {
          assert.equal(Math.round(row.origin * 10), position);
          assert.ok(row.walkDistance <= (cap ?? length / 2));
          if (row.index === 0) assert.equal(row.walkDistance, 0);
          else assert.equal(session.rows[row.index - 1].next, row.start);
          const step = Math.round(row.walkDistance * 10);
          position = (position + row.walkDirection * step + lap) % lap;
          starts.add(position);
          assert.equal(Math.round(row.start * 10), position);
          assert.equal(Math.round(row.travelBefore * 10), walked + row.index * (distance * 10));
          walked += step;
          position = (position + distance * 10) % lap;
          assert.equal(Math.round(row.finish * 10), position);
        }
        assert.equal(session.autoRoute.startCount, starts.size);
        assert.equal(Math.round((session.walk?.distance ?? 0) * 10), walked);
      }
    }
  }
});
