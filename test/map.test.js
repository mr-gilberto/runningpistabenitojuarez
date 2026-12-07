import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, buildSession, kilometerStops, positionInLap, formatTrackDistance } from '../core.js';
import { TRACES, defaultAnchors, defaultCalibration, upgradeDefaultAnchors, pointAtDistance } from '../map.js';
import { groupSessionStops, layoutLabels } from '../map-presentation.js';

test('new sessions use the middle lane and an upper-right origin', () => {
  assert.equal(DEFAULT_PLAN.lane, 1);
  defaultCalibration().forEach((anchors, lane) => {
    const point = pointAtDistance(lane, 0, [350, 357, 364][lane], anchors);
    assert.ok(point.x > 800 && point.y < 350);
    assert.equal(anchors[0].measured, false);
  });
});

test('the oval is centrally symmetric rather than a hand-traced outline', () => {
  for (const trace of TRACES) {
    const half = (trace.points.length - 1) / 2;
    for (let index = 0; index < half; index += 30) {
      assert.ok(Math.abs(trace.points[index].x + trace.points[index + half].x - 1140) < 1e-8);
      assert.ok(Math.abs(trace.points[index].y + trace.points[index + half].y - 1380) < 1e-8);
    }
  }
});

test('origin upgrade preserves measured and custom references', () => {
  assert.deepEqual(upgradeDefaultAnchors([{ distance: 0, fraction: 0, measured: false }], 1), defaultAnchors(1));
  const measured = [{ distance: 0, fraction: 0, measured: true }, { distance: 100, fraction: .3, measured: true }];
  assert.equal(upgradeDefaultAnchors(measured, 1), measured);
  const custom = [{ distance: 0, fraction: .45, measured: false }];
  assert.equal(upgradeDefaultAnchors(custom, 1), custom);
});

test('shared positions retain all start and finish identities', () => {
  const rows = buildSession({ ...structuredClone(DEFAULT_PLAN), lane: 0 }).rows;
  const stops = groupSessionStops(rows);
  assert.equal(stops.length, 7);
  assert.deepEqual(stops.find(stop => stop.station === 100).starts, [2]);
  assert.deepEqual(stops.find(stop => stop.station === 100).finishes, [1, 8]);
  assert.deepEqual(stops.find(stop => stop.station === 0).starts, [1, 8]);
  assert.deepEqual(stops.find(stop => stop.station === 0).finishes, [7]);
});

test('start and finish filters preserve series numbers', () => {
  const rows = buildSession(DEFAULT_PLAN).rows;
  const starts = groupSessionStops(rows, 'starts');
  assert.ok(starts.every(stop => stop.finishes.length === 0));
  assert.equal(starts.reduce((count, stop) => count + stop.starts.length, 0), rows.length);
  const finish = groupSessionStops([rows[4]], 'finishes')[0];
  assert.deepEqual(finish.finishes, [5]);
  assert.equal(finish.station, rows[4].finish);
});

test('kilometer endpoints account for lane, start and direction', () => {
  assert.deepEqual(kilometerStops(0, 357, 1, 5000).map(stop => stop.station), [286, 215, 144, 73, 2]);
  assert.deepEqual(kilometerStops(0, 357, -1, 5000).map(stop => stop.station), [71, 142, 213, 284, 355]);
  assert.deepEqual(kilometerStops(50, 350, 1, 2000).map(stop => stop.station), [0, 300]);
  assert.equal(kilometerStops(0, 357, 1, 999).length, 0);
});

test('visible meter labels remain relative to the runner after dragging and reversing', () => {
  assert.equal(positionInLap(200, 100, 357, 1), 100);
  assert.equal(positionInLap(50, 100, 357, -1), 50);
  assert.equal(positionInLap(0, 100, 357, 1), 257);
  assert.equal(positionInLap(100, 100, 357, -1), 0);
  assert.equal(formatTrackDistance(100, 357), '100 m de recorrido');
  assert.equal(formatTrackDistance(357, 357), '1 vuelta completa');
  assert.equal(formatTrackDistance(714, 357), '2 vueltas completas');
  assert.equal(formatTrackDistance(1000, 357), '2 vueltas + 286 m');
});

test('labels fit mobile and desktop maps without covering other labels or the drag handle', () => {
  const stops = groupSessionStops(buildSession(DEFAULT_PLAN).rows, 'finishes');
  for (const width of [277, 290, 360, 780]) {
    const height = 570;
    const scale = Math.min(width / 1148, height / 1393);
    const project = station => {
      const point = pointAtDistance(1, station, 357, defaultAnchors(1));
      return { x: point.x * scale + (width - 1148 * scale) / 2, y: point.y * scale + (height - 1393 * scale) / 2 };
    };
    const initial = project(0);
    const blockers = [
      { x: initial.x - 40, y: initial.y - 25, width: 80, height: 64 },
      ...stops.map(stop => { const point = project(stop.station); return { x: point.x - 8, y: point.y - 8, width: 16, height: 16 }; }),
    ];
    const labels = layoutLabels(stops.map(stop => ({ ...project(stop.station), width: width < 450 ? 124 : 132, height: 44 })), width, height, blockers);
    assert.equal(labels.length, stops.length, 'all normal-session points must remain visible');
    const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    labels.forEach((label, index) => {
      assert.ok(label.x >= 0 && label.x + label.width <= width);
      assert.ok(label.y >= 53 && label.y + label.height <= height - 47);
      blockers.forEach(blocker => assert.ok(!overlaps(label, blocker), 'label covers a track point'));
      labels.slice(index + 1).forEach(other => assert.ok(!overlaps(label, other), 'overlap at width ' + width));
    });
  }
});
