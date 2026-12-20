import test from 'node:test';
import assert from 'node:assert/strict';
import { LAP_LENGTHS, buildDistanceSession, DEFAULT_PLAN, nearestFinishReference } from '../core.js';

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

test('calculator runs counterclockwise even for a legacy clockwise plan', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    const result = buildDistanceSession({ ...plan, lane, direction: -1, start: 69.4 }, 200, 4);
    assert.equal(result.plan.direction, 1);
    for (const [index, row] of result.rows.entries()) {
      assert.ok(Math.abs(row.start - (69.4 + index * 200) % length) < 1e-7);
      assert.ok(Math.abs(row.finish - (69.4 + (index + 1) * 200) % length) < 1e-7);
    }
  }
});

test('distance calculator rejects incomplete counts and supports its visible limits', () => {
  assert.equal(buildDistanceSession(plan, 10000, 50).workDistance, 500000);
  for (const count of [0, -1, 51, NaN, Infinity, 1.5]) assert.throws(() => buildDistanceSession(plan, 200, count));
  for (const distance of [0, 10001, NaN]) assert.throws(() => buildDistanceSession(plan, distance, 4));
});

test('the first run always begins where the runner is, without an approach or a final walk', () => {
  for (const lane of [0, 1, 2]) for (const distance of [1, 25, 100, 150, 200, 300, 317.3, 800, 10000]) {
    const single = buildDistanceSession({ ...plan, start: 310, lane }, distance, 1, true);
    assert.equal(single.walk, null);
    assert.equal(single.rows[0].start, 310);
    assert.equal(single.rows[0].walkDistance, 0);
    assert.equal(single.rows[0].next, single.rows[0].finish);
  }
});

test('300 m repeats have a single forward approach between two runs, depending on the lane', () => {
  for (const [lane, meters] of [50, 57, 64].entries()) {
    const original = { ...plan, lane, start: 310 };
    const normal = buildDistanceSession(original, 300, 2);
    const optimized = buildDistanceSession(original, 300, 2, true);
    assert.equal(normal.walk, null);
    assert.equal(optimized.walk.distance, meters);
    assert.equal(optimized.rows[1].walkDirection, 1);
    assert.deepEqual(optimized.rows.map(r => r.start), [310, 310]);
    assert.equal(optimized.workDistance, 600);
    assert.equal(optimized.targetSeconds, normal.targetSeconds);
    assert.equal(original.start, 310);
  }
});

test('200 m walks back to the opposite start only between runs', () => {
  for (const [lane, delta] of [25, 21.5, 18].entries()) {
    const result = buildDistanceSession({ ...plan, lane }, 200, 2, true);
    const half = result.length / 2;
    assert.deepEqual(result.rows.map(r => [r.walkDirection, r.walkDistance, r.start, r.finish]), [
      [0, 0, 0, 200], [-1, delta, half, delta],
    ]);
    assert.equal(result.workDistance, 400);
    assert.equal(result.walk.distance, delta);
  }
});

test('a distant landmark never forces a long approach and later laps are recalculated', () => {
  const legs = (distance, count, options) => buildDistanceSession(plan, distance, count, true, options)
    .rows.map(row => [row.origin, row.walkDirection * row.walkDistance, row.start, row.finish]);
  assert.deepEqual(legs(100, 4), [
    [0, 0, 0, 100], [100, 0, 100, 200], [200, -21.5, 178.5, 278.5], [278.5, 0, 278.5, 21.5],
  ]);
  assert.deepEqual(legs(300, 2), [[0, 0, 0, 300], [300, 57, 0, 300]]);
  assert.deepEqual(legs(300, 2, { walkLimit: 50 }), [[0, 0, 0, 300], [300, 0, 300, 243]]);
  assert.deepEqual(legs(150, 2), [[0, 0, 0, 150], [150, 28.5, 178.5, 328.5]]);
  assert.deepEqual(legs(800, 3).at(-1), [172, 6.5, 178.5, 264.5]);
  assert.deepEqual(legs(400, 4), legs(400, 50).slice(0, 4));
  assert.throws(() => legs(300, 2, { walkLimit: -1 }));
});

test('adding laps never changes the landmarks or the approach for the same finish', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    for (const distance of [100, 150, 178, 200, 300, 350]) {
      const base = buildDistanceSession({ ...plan, lane, start: 83 }, distance, 2, true);
      for (const laps of [1, 2, 5]) {
        const longer = buildDistanceSession({ ...plan, lane, start: 83 }, distance + laps * length, 2, true);
        assert.deepEqual(longer.walk, base.walk);
        assert.deepEqual(longer.reference, base.reference);
        assert.equal(longer.rows[0].finish, base.rows[0].finish);
      }
    }
  }
});

test('nearest reference uses a signed gap, with ties resolved in favor of the start', () => {
  assert.deepEqual(nearestFinishReference(100, 357), { opposite: true, delta: -78.5 });
  assert.deepEqual(nearestFinishReference(400, 357), { opposite: false, delta: 43 });
  assert.deepEqual(nearestFinishReference(1000, 357), { opposite: false, delta: -71 });
  assert.deepEqual(nearestFinishReference(178.5, 357), { opposite: true, delta: 0 });
  assert.deepEqual(nearestFinishReference(89.25, 357), { opposite: false, delta: 89.25 });
  assert.deepEqual(nearestFinishReference(267.75, 357), { opposite: false, delta: -89.25 });
});

test('every 0.1 m increment around the track matches an independent integer calculation across 50 repetitions', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    // Test all possible remainders in decimeters, including exact ties after many laps.
    const cycle = length * 10;
    const benchmarks = [0, cycle, cycle / 2];
    for (let distance = 10; distance < cycle + 10; distance++) {
      const session = buildDistanceSession({ ...plan, lane, start: length - 0.1 }, distance / 10, 50, true);
      let position = 0;
      for (const row of session.rows) {
        const closest = benchmarks.reduce((best, next) =>
          Math.abs(position - next) < Math.abs(position - best) ? next : best);
        const walk = Math.abs(closest - position) <= 650 ? closest - position : 0;
        assert.equal(Math.round(row.walkDistance * 10), Math.abs(walk));
        assert.equal(row.walkDirection, Math.sign(walk));
        assert.equal(Math.round(row.start * 10), (cycle - 1 + position + walk) % cycle);
        position = (position + walk + distance) % cycle;
        assert.equal(Math.round(row.finish * 10), (cycle - 1 + position) % cycle);
      }
    }
  }
});

test('short approaches preserve all repetitions and original running time across lanes and starts', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    for (const start of [0, 69.4, length - 0.1]) for (const distance of [1, 71.4, 150, 199.9, 300, 350, 357, 364, 10000]) {
      for (const count of [1, 4, 5, 50]) {
        const { rows, walk, workDistance, targetSeconds } = buildDistanceSession({ ...plan, lane, start }, distance, count, true);
        assert.equal(workDistance, count * distance);
        assert.ok(Math.abs(targetSeconds - workDistance * 0.3) < 1e-7);
        assert.equal(rows.length, count);
        let walked = 0;
        let shift = 0;
        for (const [i, row] of rows.entries()) {
          const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' != ' + b);
          close(row.origin, i ? rows[i - 1].finish : start);
          close(row.travelBefore, i * distance + walked);
          assert.equal(row.distance, distance);
          if (i) close(rows[i - 1].next, row.start);
          // The shift is signed, while all walking contributes to the total distance.
          const predicted = i * distance + shift;
          const nearest = Math.round(predicted / (length / 2)) * (length / 2);
          close(row.walkDistance, Math.abs(nearest - predicted) <= 65 ? Math.abs(nearest - predicted) : 0);
          walked += row.walkDistance;
          shift += row.walkDirection * row.walkDistance;
          const station = travel => {
            const remainder = ((start + travel) % length + length) % length;
            return length - remainder < 1e-7 ? 0 : remainder;
          };
          close(row.start, station(i * distance + shift));
          close(row.finish, station((i + 1) * distance + shift));
        }
        assert.ok(Math.abs((walk?.distance ?? 0) - walked) < 1e-7);
      }
    }
  }
});

test('nearest, initial and forward-only walks respect the same cap on every recovery', () => {
  const start = 333.5;
  const run = (walkMode, walkLimit, optimize = true) => buildDistanceSession(
    { ...plan, lane: 0, start }, 200, 4, optimize, { walkMode, walkLimit });
  const legs = session => session.rows.map(r => r.walkDistance ? r.walkDistance * r.walkDirection : 0);
  assert.deepEqual(legs(run('nearest', 25)), [0, -25, -25, -25]);
  assert.deepEqual(legs(run('origin', 150)), [0, 150, 150, 150]);
  assert.deepEqual(legs(run('forward', 150)), [0, 150, 150, 150]);
  assert.deepEqual(legs(run('origin', 149)), [0, 0, -50, 0]);
  assert.deepEqual(legs(run('forward', 149)), [0, 0, 125, 0]);
  for (const mode of ['nearest', 'origin', 'forward']) {
    assert.equal(run(mode, 0).walk, null);
    assert.equal(run(mode, 150, false).walk, null);
    const session = run(mode, 150);
    assert.equal(session.rows[0].start, start);
    assert.equal(session.rows.at(-1).next, session.rows.at(-1).finish);
    assert.equal(session.workDistance, 800);
    assert.equal(session.targetSeconds, 240);
    assert.equal(session.walk.distance, legs(session).reduce((sum, n) => sum + Math.abs(n), 0));
  }
  assert.throws(() => run('unknown', 150));
});

test('a calibrated opposite point changes the forward distance and can require more than half a lap', () => {
  const run = walkLimit => buildDistanceSession({ ...plan, lane: 0, start: 302 }, 10, 2, true,
    { walkMode: 'forward', oppositeOffset: 201.5, walkLimit });
  assert.equal(run(191).walk, null);
  const session = run(192);
  assert.equal(session.walk.distance, 191.5);
  assert.equal(session.rows[1].start, 153.5);
  assert.equal(session.rows[1].finish, 163.5);
});
