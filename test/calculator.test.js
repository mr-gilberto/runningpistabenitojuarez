import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, buildSession, validatePlan, formatTime, formatPace, parsePace, mod } from '../core.js';
import { TRACES, defaultAnchors, validateAnchors, fractionAtDistance, distanceAtFraction, pointAtFraction, nearestFraction, routePath } from '../map.js';

const plan = changes => ({ ...structuredClone(DEFAULT_PLAN), lane: 0, ...changes });
const close = (actual, expected, tolerance = 1e-7) => assert.ok(Math.abs(actual - expected) < tolerance, actual + ' != ' + expected);

test('100 m repeats advance from each finish and wrap at 350 m', () => {
  const session = buildSession(plan({}));
  assert.deepEqual(session.rows.map(row => row.finish), [100, 200, 300, 50, 150, 250, 0, 100]);
  assert.deepEqual(session.rows.map(row => row.start), [0, 100, 200, 300, 50, 150, 250, 0]);
  assert.equal(session.workDistance, 800);
  assert.equal(session.targetSeconds, 240);
});

test('400 m is a lap plus the correct lane-specific remainder', () => {
  for (const [lane, expected] of [[0, 50], [1, 43], [2, 36]]) {
    const row = buildSession(plan({ lane, blocks: [{ count: 1, distance: 400 }] })).rows[0];
    assert.equal(row.finish, expected);
    assert.equal(row.laps, 1);
    assert.equal(row.remainder, expected);
  }
});

test('jogging recovery moves the next start and excludes recovery after the last repeat', () => {
  const session = buildSession(plan({ blocks: [{ count: 3, distance: 100 }], recovery: { mode: 'jog', distance: 100 } }));
  assert.deepEqual(session.rows.map(row => row.start), [0, 200, 50]);
  assert.deepEqual(session.rows.map(row => row.finish), [100, 300, 150]);
  assert.equal(session.recoveryDistance, 200);
  assert.equal(session.workDistance, 300);
});

test('returning to the initial start does not chain the prior finish', () => {
  const session = buildSession(plan({ start: 50, recovery: { mode: 'fixed', distance: 0 } }));
  assert.ok(session.rows.every(row => row.start === 50 && row.finish === 150));
});

test('clockwise running preserves the fixed counterclockwise station reference', () => {
  const session = buildSession(plan({ direction: -1, start: 25, blocks: [{ count: 2, distance: 100 }] }));
  assert.deepEqual(session.rows.map(row => [row.start, row.finish]), [[25, 275], [275, 175]]);
});

test('mixed blocks carry position across their boundary and compute target time by distance', () => {
  const session = buildSession(plan({ blocks: [{ count: 2, distance: 100 }, { count: 1, distance: 400 }] }));
  assert.deepEqual(session.rows.map(row => row.finish), [100, 200, 250]);
  assert.deepEqual(session.rows.map(row => row.seconds), [30, 30, 120]);
  assert.equal(session.workDistance, 600);
});

test('seconds mode derives the correct pace for each distance', () => {
  const session = buildSession(plan({ target: { mode: 'seconds', pace: 'unused', seconds: 45 }, blocks: [{ count: 1, distance: 100 }, { count: 1, distance: 200 }] }));
  assert.deepEqual(session.rows.map(row => row.seconds), [45, 45]);
  assert.deepEqual(session.rows.map(row => row.pace), [450, 225]);
});

test('inactive settings survive JSON storage while invalid active settings still fail', () => {
  const draft = plan({ recovery: { mode: 'stay', distance: 150 }, target: { mode: 'pace', pace: '4:30', seconds: NaN } });
  const saved = JSON.parse(JSON.stringify(validatePlan(draft)));
  assert.equal(saved.recovery.distance, 150);
  assert.equal(saved.target.seconds, 30);
  assert.deepEqual(validatePlan(saved), saved);
  assert.equal(validatePlan({ ...saved, recovery: { ...saved.recovery, mode: 'jog' } }).recovery.distance, 150);
  assert.throws(() => validatePlan({ ...draft, target: { ...draft.target, mode: 'seconds' } }), error => error.field === 'target.seconds');
  assert.throws(() => validatePlan({ ...draft, recovery: { mode: 'jog', distance: NaN } }), error => error.field === 'recovery.distance');
});

test('positions and effort totals match independent cumulative calculations across lanes, directions and targets', () => {
  const wrap = (value, length) => (value % length + length) % length;
  for (const [lane, length] of [350, 357, 364].entries()) {
    for (const direction of [1, -1]) for (const recoveryMode of ['stay', 'jog', 'fixed']) {
      for (const start of [0, 25.5, 349.9]) for (const distance of [100, 200, 300, 350, 357, 364, 400, 600, 800, 1000, 1200, 1600]) {
        for (const target of [
          { mode: 'pace', pace: '3:45', seconds: 30, perKm: 225 },
          { mode: 'pace', pace: '4:30', seconds: 30, perKm: 270 },
          { mode: 'pace', pace: '5:00', seconds: 30, perKm: 300 },
          { mode: 'pace', pace: '6:15', seconds: 30, perKm: 375 },
          { mode: 'seconds', pace: '5:00', seconds: 47.5 },
        ]) {
          const result = buildSession(plan({ lane, direction, start, blocks: [{ count: 3, distance }, { count: 2, distance: 200 }], target, recovery: { mode: recoveryMode, distance: 150 } }));
          let workBefore = 0;
          let effortSeconds = 0;
          for (const [index, row] of result.rows.entries()) {
            const expectedStart = recoveryMode === 'fixed' ? start : wrap(start + direction * (workBefore + (recoveryMode === 'jog' ? index * 150 : 0)), length);
            close(row.start, expectedStart);
            close(row.finish, wrap(expectedStart + direction * row.distance, length));
            const seconds = target.mode === 'pace' ? row.distance * target.perKm / 1000 : 47.5;
            close(row.seconds, seconds);
            close(row.pace, seconds * 1000 / row.distance);
            effortSeconds += seconds;
            workBefore += row.distance;
          }
          assert.equal(result.workDistance, 3 * distance + 400);
          assert.equal(result.recoveryDistance, recoveryMode === 'jog' ? 600 : 0);
          close(result.targetSeconds, effortSeconds);
        }
      }
    }
  }
});

test('whole laps end on their start, and decimal positions do not drift at zero', () => {
  const session = buildSession(plan({ start: 25, blocks: [{ count: 2, distance: 700 }] }));
  assert.ok(session.rows.every(row => row.finish === 25 && row.laps === 2 && row.remainder === 0));
  close(mod(349.9 + 0.1, 350), 0);
  close(mod(-0.1, 350), 349.9);
});

test('invalid and oversized plans fail before calculation', () => {
  for (const changes of [
    { lane: 3 }, { start: 350 }, { start: -1 }, { start: NaN }, { direction: 0 },
    { blocks: [] }, { blocks: [{ count: 1.5, distance: 100 }] },
    { blocks: [{ count: 1, distance: 0 }] }, { blocks: [{ count: 50, distance: 100 }, { count: 50, distance: 100 }, { count: 50, distance: 100 }, { count: 50, distance: 100 }, { count: 1, distance: 100 }] },
    { target: { mode: 'pace', pace: '5:99' } }, { target: { mode: 'seconds', seconds: 0 } },
    { recovery: { mode: 'jog', distance: -1 } },
  ]) assert.throws(() => validatePlan(plan(changes)));
  assert.throws(() => parsePace('0:00'));
  assert.equal(parsePace('4:30'), 270);
});

test('time formatting carries into minutes before adding a decimal', () => {
  assert.equal(formatTime(59.96), '1:00');
  assert.equal(formatTime(27), '0:27');
  assert.equal(formatTime(27.5), '0:27.5');
  assert.equal(formatPace(299.8), '5:00 /km');
});

test('validation identifies the exact field so a form can explain and focus an error', () => {
  const cases = [
    [{ blocks: [{ count: 2, distance: 100 }, { count: 0, distance: 400 }] }, 'blocks.1.count'],
    [{ blocks: [{ count: 6, distance: NaN }] }, 'blocks.0.distance'],
    [{ target: { mode: 'pace', pace: '4:', seconds: 30 } }, 'target.pace'],
    [{ target: { mode: 'seconds', pace: '5:00', seconds: -1 } }, 'target.seconds'],
    [{ recovery: { mode: 'jog', distance: NaN } }, 'recovery.distance'],
    [{ start: 350 }, 'start'],
  ];
  for (const [changes, field] of cases) assert.throws(() => validatePlan(plan(changes)), error => error.field === field);
});

test('calibration interpolates through measured points and wraps around a displaced origin', () => {
  const anchors = validateAnchors([
    { distance: 0, fraction: 0.8, measured: true },
    { distance: 100, fraction: 0.1, measured: true },
    { distance: 250, fraction: 0.5, measured: true },
  ], 350);
  close(fractionAtDistance(0, 350, anchors), 0.8);
  close(fractionAtDistance(100, 350, anchors), 0.1);
  close(fractionAtDistance(250, 350, anchors), 0.5);
  close(fractionAtDistance(50, 350, anchors), 0.95);
  for (let station = 0; station < 350; station += 1.1) close(distanceAtFraction(fractionAtDistance(station, 350, anchors), 350, anchors), station);
});

test('calibration rejects reversed points, duplicate positions, and missing zero', () => {
  assert.throws(() => validateAnchors([{ distance: 50, fraction: 0.1 }], 350));
  assert.throws(() => validateAnchors([{ distance: 0, fraction: 0 }, { distance: 100, fraction: 0.6 }, { distance: 200, fraction: 0.3 }], 350));
  assert.throws(() => validateAnchors([{ distance: 0, fraction: 0 }, { distance: 100, fraction: 0 }], 350));
});

test('all lane traces are closed, bounded and project back onto their route', () => {
  for (const trace of TRACES) {
    assert.deepEqual(trace.points[0], trace.points.at(-1));
    for (const point of trace.points) assert.ok(point.x > 0 && point.x < 1148 && point.y > 0 && point.y < 1393);
    for (let fraction = 0.03; fraction < 1; fraction += 0.13) {
      const point = pointAtFraction(trace, fraction);
      const projected = nearestFraction(trace, point);
      close(projected.fraction, fraction);
      close(projected.distance, 0);
    }
  }
  const path = routePath(0, 300, 100, 1, 350, defaultAnchors());
  assert.ok(path.startsWith('M'));
  assert.ok(!path.includes('NaN'));
});
