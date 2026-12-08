import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, buildSession, kilometerStops, positionInLap, formatTrackDistance } from '../core.js';
import { TRACK_SHAPE, TRACES, defaultAnchors, defaultCalibration, upgradeDefaultAnchors, pointAtFraction, pointAtDistance, describeTrackPoint } from '../map.js';
import { groupSessionStops, sessionMarkerStops, seriesColorToken, groupKilometerStops, layoutLabels, markerNumber } from '../map-presentation.js';

test('new sessions use the middle lane and an upper-right origin', () => {
  assert.equal(DEFAULT_PLAN.lane, 1);
  const originalStartFractions = [0.3994449334216732, 0.3987715572167465, 0.3980419606553658];
  defaultCalibration().forEach((anchors, lane) => {
    const point = pointAtDistance(lane, 0, [350, 357, 364][lane], anchors);
    assert.ok(point.x > 800 && point.y < 350);
    assert.equal(anchors[0].measured, false);
    assert.ok(Math.abs(anchors[0].fraction - originalStartFractions[lane]) < 1e-10);
  });
});

test('the shape has parallel long straights and round ends rather than elliptical sides', () => {
  const unrotate = point => {
    const dx = point.x - TRACK_SHAPE.centerX; const dy = point.y - TRACK_SHAPE.centerY;
    return { x: dx * Math.cos(TRACK_SHAPE.rotation) + dy * Math.sin(TRACK_SHAPE.rotation),
      y: -dx * Math.sin(TRACK_SHAPE.rotation) + dy * Math.cos(TRACK_SHAPE.rotation) };
  };
  TRACES.forEach((trace, lane) => {
    const radius = TRACK_SHAPE.radius + lane * 9;
    const right = [.20, .25, .30].map(fraction => unrotate(pointAtFraction(trace, fraction)));
    const left = [.70, .75, .80].map(fraction => unrotate(pointAtFraction(trace, fraction)));
    right.forEach(point => assert.ok(Math.abs(point.x - radius) < 1e-6));
    left.forEach(point => assert.ok(Math.abs(point.x + radius) < 1e-6));
    assert.ok(Math.abs(right[0].y - right[2].y) > 250);
    for (const fraction of [.05, .45, .55, .95]) {
      const point = unrotate(pointAtFraction(trace, fraction));
      const centerY = point.y < 0 ? -TRACK_SHAPE.straight / 2 : TRACK_SHAPE.straight / 2;
      assert.ok(Math.abs(Math.hypot(point.x, point.y - centerY) - radius) < .02);
    }
    const half = (trace.points.length - 1) / 2;
    for (let index = 0; index < half; index += 30) {
      assert.ok(Math.abs(trace.points[index].x + trace.points[index + half].x - 2 * TRACK_SHAPE.centerX) < 1e-8);
      assert.ok(Math.abs(trace.points[index].y + trace.points[index + half].y - 2 * TRACK_SHAPE.centerY) < 1e-8);
    }
  });
});

test('origin upgrade preserves measured and custom references', () => {
  assert.deepEqual(upgradeDefaultAnchors([{ distance: 0, fraction: 0, measured: false }], 1), defaultAnchors(1));
  const measured = [{ distance: 0, fraction: 0, measured: true }, { distance: 100, fraction: .3, measured: true }];
  assert.equal(upgradeDefaultAnchors(measured, 1), measured);
  const custom = [{ distance: 0, fraction: .45, measured: false }];
  assert.equal(upgradeDefaultAnchors(custom, 1), custom);
  assert.deepEqual(upgradeDefaultAnchors([{ distance: 0, fraction: .4023491333384299, measured: false }], 1), defaultAnchors(1));
  const measuredEllipse = [{ distance: 0, fraction: .4023491333384299, measured: true }];
  assert.equal(upgradeDefaultAnchors(measuredEllipse, 1), measuredEllipse);
});

test('point details describe recognizable track zones', () => {
  const anchors = [{ distance: 0, fraction: 0, measured: true }];
  assert.equal(describeTrackPoint(0, 350 * .25, 350, anchors), 'Recta derecha · a media cancha');
  assert.equal(describeTrackPoint(0, 350 * .75, 350, anchors), 'Recta izquierda · a media cancha');
  assert.ok(describeTrackPoint(0, 175, 350, anchors).startsWith('Curva superior'));
  assert.ok(describeTrackPoint(0, 0, 350, defaultAnchors(0)).startsWith('Curva superior'));
});

test('label placement prefers leaving the running route unobstructed', () => {
  const items = [{ x: 60, y: 100, width: 60, height: 44 }];
  const blockers = [{ x: 52, y: 92, width: 16, height: 16 }];
  const track = { x: 10, y: 115, width: 70, height: 100 };
  const cover = box => Math.max(0, Math.min(box.x + box.width, track.x + track.width) - Math.max(box.x, track.x))
    * Math.max(0, Math.min(box.y + box.height, track.y + track.height) - Math.max(box.y, track.y));
  const baseline = layoutLabels(items, 300, 570, blockers)[0];
  const preferred = layoutLabels(items, 300, 570, blockers, [track])[0];
  assert.ok(cover(baseline) > 0);
  assert.ok(cover(preferred) < cover(baseline));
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

test('the selected series keeps distinct start and finish markers in either filter', () => {
  const rows = buildSession({ ...structuredClone(DEFAULT_PLAN), lane: 0 }).rows;
  for (const filter of ['starts', 'finishes', 'both']) {
    const stops = sessionMarkerStops(rows, filter, 2);
    assert.ok(stops.some(stop => stop.kind === 'start' && stop.station === rows[2].start && stop.starts.includes(3)));
    assert.ok(stops.some(stop => stop.kind === 'finish' && stop.station === rows[2].finish && stop.finishes.includes(3)));
    assert.equal(new Set(stops.map(stop => stop.key)).size, stops.length);
    stops.forEach(stop => assert.ok(stop.starts.length === 0 || stop.finishes.length === 0));
  }
  const both = sessionMarkerStops(rows, 'both', 0).filter(stop => stop.station === 100);
  assert.deepEqual(both.map(stop => [stop.kind, stop.starts, stop.finishes]), [['start', [2], []], ['finish', [], [1, 8]]]);
});

test('whole laps keep two roles at the same measured point and stable series colors', () => {
  const rows = buildSession({ ...structuredClone(DEFAULT_PLAN), lane: 0, blocks: [{ count: 2, distance: 350 }] }).rows;
  const stops = sessionMarkerStops(rows, 'finishes', 1);
  assert.equal(stops.length, 2);
  assert.equal(stops[0].station, stops[1].station);
  assert.notEqual(stops[0].kind, stops[1].kind);
  assert.notEqual(seriesColorToken(1), seriesColorToken(2));
  for (let number = 1; number <= 200; number++) assert.equal(seriesColorToken(number), seriesColorToken(number + 8));
});

test('kilometer endpoints account for lane, start and direction', () => {
  assert.deepEqual(kilometerStops(0, 357, 1, 5000).map(stop => stop.station), [286, 215, 144, 73, 2]);
  assert.deepEqual(kilometerStops(0, 357, -1, 5000).map(stop => stop.station), [71, 142, 213, 284, 355]);
  assert.deepEqual(kilometerStops(50, 350, 1, 2000).map(stop => stop.station), [0, 300]);
  assert.equal(kilometerStops(0, 357, 1, 999).length, 0);
});

test('marker numbers distinguish series, arrival laps and kilometers, including shared points', () => {
  assert.equal(markerNumber({ distance: 800 }, 1, 357), '3');
  assert.equal(markerNumber({ distance: 714 }, 1, 357), '2');
  assert.equal(markerNumber({ distance: 100 }, 1, 357), '1');
  assert.equal(markerNumber({ starts: [], finishes: [1, 8] }, 8, 350), '8+');
  assert.equal(markerNumber({ starts: [200], finishes: [] }, 1, 350), '200');
  assert.equal(markerNumber({ starts: [200], finishes: [200] }, 1, 350), '200');
  assert.equal(markerNumber({ kilometers: [1, 8] }, 8, 350), '1+');
});

test('coincident kilometer markers retain all kilometers after moving the start or reversing', () => {
  for (const direction of [1, -1]) {
    const grouped = groupKilometerStops(kilometerStops(50, 350, direction, 10000), 350);
    assert.equal(grouped.length, 7);
    assert.deepEqual(grouped.flatMap(stop => stop.kilometers).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const shared = grouped.find(stop => stop.kilometers.includes(1));
    assert.deepEqual(shared.kilometers, [1, 8]);
    assert.equal(shared.travel, 1000);
    assert.equal(shared.remainder, 300);
  }
});

test('small numbered markers stay separate from each other and the start handle', () => {
  const blocker = { x: 140, y: 80, width: 80, height: 64 };
  const stops = [{ x: 180, y: 105, width: 18, height: 18 }, { x: 180, y: 105, width: 18, height: 18 }, { x: 180, y: 116, width: 18, height: 18 }, { x: 80, y: 220, width: 18, height: 18 }];
  const markers = layoutLabels(stops, 277, 400, [blocker], [], true);
  assert.equal(markers.length, stops.length);
  const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  markers.forEach((marker, index) => {
    assert.ok(!overlaps(marker, blocker));
    assert.ok(marker.y >= 53 && marker.y + marker.height <= 353);
    markers.slice(index + 1).forEach(other => assert.ok(!overlaps(marker, other)));
  });
  assert.equal(markers[3].x, 71);
  assert.equal(markers[3].y, 211);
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
