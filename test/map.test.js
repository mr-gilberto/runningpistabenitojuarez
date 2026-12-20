import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, LAP_LENGTHS, buildSession, buildDistanceSession, kilometerStops, positionInLap, formatTrackDistance } from '../core.js';
import { MAP_SCALE, TRACK_METERS, TRACK_SHAPE, TRACES, defaultAnchors, defaultCalibration, cornerStations, upgradeDefaultAnchors, upgradeOffsetStart, pointAtFraction, pointAtDistance, describeTrackPoint, mirroredStartOffset, initialFromRunStart, routePath } from '../map.js';
import { formatElapsed, groupSessionStops, sessionMarkerStops, seriesColorToken, groupKilometerStops, layoutStart, layoutLabels, markerNumber, runStopLabel, runDistanceText, runBreakdown, finishLocation, checkpointLabel, startTimeLabel, kilometerLabel, labelLeader, finishCue } from '../map-presentation.js';

test('three 1,000 m repetitions show the full run on every finish, excluding the two walks', () => {
  const session = buildDistanceSession({ ...DEFAULT_PLAN, lane: 0, start: 77.9 }, 1000, 3, true);
  const { plan, rows, length } = session;
  assert.equal(rows[0].walkDistance, 0);
  for (const row of rows.slice(1)) assert.ok(Math.abs(row.walkDistance - 50) < 1e-7);
  assert.equal(runDistanceText(session.workDistance), '3,000 m corridos');
  assert.ok(Math.abs(session.workDistance + session.walk.distance - 3100) < 1e-7);
  for (const row of rows) {
    const offset = positionInLap(row.finish, plan.start, length, plan.direction);
    const stop = sessionMarkerStops([row], 'both', row.index).find(item => item.kind === 'finish');
    assert.equal(runBreakdown(row, length), '2 vueltas de 350 m + 300 m');
    assert.equal(finishLocation(offset, length), 'Terminas 50 m antes de tu salida inicial');
    assert.deepEqual(runStopLabel(stop, offset, row), {
      title: 'Meta de la repetición ' + (row.index + 1), lines: ['1,000 m corridos', '2 vueltas completas'],
    });
  }
  const shared = sessionMarkerStops(rows, 'both', 1).find(item => item.kind === 'finish');
  assert.deepEqual(runStopLabel(shared, 300, rows[0]), { title: '3 metas', lines: ['1,000 m cada una', '2 vueltas por repetición'] });
});

test('lane, initial position and intervening walks change the location but keep the full distance', () => {
  for (const [lane, remainder] of [300, 286, 272].entries()) {
    for (const optimize of [false, true]) {
      const { plan, rows, length } = buildDistanceSession({ ...DEFAULT_PLAN, lane, start: 327.4 }, 1000, 4, optimize);
      for (const row of rows) {
        assert.equal(runBreakdown(row, length), '2 vueltas de ' + length + ' m + ' + remainder + ' m');
        const offset = positionInLap(row.finish, plan.start, length, plan.direction);
        const stop = sessionMarkerStops([row], 'both', row.index).find(item => item.kind === 'finish');
        assert.deepEqual(runStopLabel(stop, offset, row).lines, ['1,000 m corridos', '2 vueltas completas']);
      }
    }
  }
});

test('short, exact and fractional runs never use the track remainder as the distance label', () => {
  for (const [distance, lines, breakdown] of [
    [100, ['100 m corridos'], ''], [350, ['350 m corridos'], ''],
    [700, ['700 m corridos', '2 vueltas completas'], '2 vueltas de 350 m'],
    [1050.1, ['1,050.1 m corridos', '3 vueltas completas'], '3 vueltas de 350 m + 0.1 m'],
  ]) {
    const { rows, length } = buildDistanceSession({ ...DEFAULT_PLAN, lane: 0 }, distance, 1);
    const stop = sessionMarkerStops(rows, 'both', 0).find(item => item.kind === 'finish');
    assert.deepEqual(runStopLabel(stop, stop.station, rows[0], true), { title: 'Meta', lines });
    assert.equal(runBreakdown(rows[0], length), breakdown);
  }
});

test('lap count appears only after two complete circuits per run in the current lane', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    for (const distance of [length, 2 * length - .1, 2 * length, 2 * length + .1]) {
      const { rows } = buildDistanceSession({ ...DEFAULT_PLAN, lane }, distance, 3, true);
      const row = rows[2];
      const stops = sessionMarkerStops([row], 'both', row.index);
      const finish = stops.find(stop => stop.kind === 'finish');
      const start = stops.find(stop => stop.kind === 'start');
      const visible = distance >= 2 * length;
      assert.equal(runStopLabel(finish, finish.station, row).lines[1], visible ? '2 vueltas completas' : undefined);
      assert.equal(runStopLabel(start, start.station, row).lines.length, 1);
      assert.equal(Boolean(runBreakdown(row, length)), visible);
    }
  }
});

test('both rims match the satellite spans while all three routes retain their measured lengths', () => {
  const { straight, outerRadius, innerRadius, radii, laneWidth } = TRACK_METERS;
  // Independent end-to-end and cross-track measurements in metres, obscured in places.
  for (const [radius, width, height] of [[outerRadius, 89.40, 135.67], [innerRadius, 80.09, 127.83]]) {
    assert.ok(Math.abs(2 * radius - width) < 1);
    assert.ok(Math.abs(2 * radius + straight - height) < 1);
  }
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    assert.ok(Math.abs(2 * straight + 2 * Math.PI * radii[lane] - length) < 1e-9);
    assert.ok(Math.abs(TRACES[lane].total / MAP_SCALE - length) < .003);
    assert.ok(Math.abs(radii[lane] - innerRadius - (lane + .5) * laneWidth) < 1e-9);
  }
  assert.ok(radii.at(-1) + laneWidth / 2 < outerRadius);
});

test('the projected rims follow the visible points of the satellite reference', () => {
  // Points picked on the same north-up view. Scale comes from the outer length tool.
  const pixelsPerMeter = Math.hypot(154, 952) / 135.67;
  const rims = [
    [TRACK_METERS.outerRadius, [
      [297, 404], [310, 343], [329, 271], [357, 222], [389, 185], [429, 151], [464, 129],
      [518, 105], [564, 94], [610, 90], [666, 94], [728, 106], [778, 126], [816, 151],
      [854, 191], [883, 232], [904, 276], [914, 343], [921, 505], [905, 610], [890, 696],
      [796, 942], [763, 973], [715, 1006], [671, 1028], [622, 1044], [570, 1050], [512, 1046],
      [469, 1036], [423, 1018], [381, 995], [350, 969], [321, 934], [294, 892], [270, 845],
    ]],
    [TRACK_METERS.innerRadius, [
      [326, 404], [338, 337], [357, 269], [379, 236], [416, 203], [467, 166], [522, 139],
      [581, 120], [623, 115], [662, 117], [728, 133], [785, 162], [830, 200], [866, 243],
      [891, 311], [888, 495], [874, 573], [862, 642], [794, 892], [765, 926], [720, 959],
      [673, 986], [621, 1006], [563, 1015], [517, 1014], [461, 999], [404, 973], [353, 933],
      [316, 877], [289, 822], [280, 770],
    ]],
  ];
  const c = Math.cos(TRACK_SHAPE.rotation);
  const s = Math.sin(TRACK_SHAPE.rotation);
  for (const [radius, points] of rims) {
    const residuals = points.map(([px, py]) => {
      const dx = (px - 589) / pixelsPerMeter;
      const dy = (py - 566.25) / pixelsPerMeter;
      const x = dx * c + dy * s;
      const y = dy * c - dx * s;
      return Math.hypot(x, Math.max(0, Math.abs(y) - TRACK_METERS.straight / 2)) - radius;
    });
    const rms = Math.sqrt(residuals.reduce((sum, d) => sum + d * d, 0) / points.length);
    assert.ok(rms < .65, 'rim fit in metres: ' + rms);
  }
});

test('route lines follow the lane through bends even between very uneven calibration marks', () => {
  const anchors = [{ distance: 0, fraction: .85 }, { distance: 1, fraction: .25 }];
  for (const direction of [-1, 1]) {
    const start = direction > 0 ? 0 : 1;
    const path = routePath(0, start, 1, direction, 350, anchors);
    const points = path.slice(1).split(' L').map(pair => pair.split(',').map(Number));
    const span = points.slice(1).reduce((total, [x, y], i) =>
      total + Math.hypot(x - points[i][0], y - points[i][1]), 0);
    assert.ok(Math.abs(span / MAP_SCALE - .4 * 350) < .01);
    const finish = pointAtDistance(0, start + direction, 350, anchors);
    assert.ok(Math.hypot(points.at(-1)[0] - finish.x, points.at(-1)[1] - finish.y) < .01);
  }
});

test('new sessions start where the left straight meets the upper bend on every lane', () => {
  assert.equal(DEFAULT_PLAN.lane, 1);
  assert.equal(DEFAULT_PLAN.start, 0);
  defaultCalibration().forEach((anchors, lane) => {
    const point = pointAtDistance(lane, 0, [350, 357, 364][lane], anchors);
    const dx = point.x - TRACK_SHAPE.centerX;
    const dy = point.y - TRACK_SHAPE.centerY;
    const x = dx * Math.cos(TRACK_SHAPE.rotation) + dy * Math.sin(TRACK_SHAPE.rotation);
    const y = -dx * Math.sin(TRACK_SHAPE.rotation) + dy * Math.cos(TRACK_SHAPE.rotation);
    assert.ok(Math.abs(x + TRACK_METERS.radii[lane] * MAP_SCALE) < .02);
    assert.ok(Math.abs(y + TRACK_SHAPE.straight / 2) < .02);
    assert.equal(anchors[0].measured, false);
  });
});

test('all four corner shortcuts follow the selected lane and measured reference', () => {
  for (const [lane, length] of [350, 357, 364].entries()) {
    for (const anchors of [defaultAnchors(lane), [{ distance: 0, fraction: .13, measured: true }, { distance: 150, fraction: .51, measured: true }]]) {
      const stations = cornerStations(lane, length, anchors);
      assert.deepEqual(stations.map(station => describeTrackPoint(lane, station, length, anchors)), [
        'Esquina superior derecha', 'Esquina superior izquierda', 'Esquina inferior izquierda', 'Esquina inferior derecha',
      ]);
    }
  }
});

test('rotating the chosen start through the center works on every lane, even with uneven calibration', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    const measured = [{ distance: 0, fraction: .85 }, { distance: 150, fraction: .23 }];
    for (const anchors of [defaultAnchors(lane), measured]) {
      for (const start of [0, 75.4, length / 2, length - .1, ...cornerStations(lane, length, anchors)]) {
        const offset = mirroredStartOffset(start, length, anchors);
        const a = pointAtDistance(lane, start, length, anchors);
        const b = pointAtDistance(lane, start + offset, length, anchors);
        assert.ok(Math.abs(a.x + b.x - 2 * TRACK_SHAPE.centerX) < 1e-7);
        assert.ok(Math.abs(a.y + b.y - 2 * TRACK_SHAPE.centerY) < 1e-7);
        assert.ok(Math.abs(offset + mirroredStartOffset(start + offset, length, anchors) - length) < 1e-7);
      }
    }
  }
});

test('each transition uses the measured distance to the rotated start and back', () => {
  const anchors = [{ distance: 0, fraction: .8 }, { distance: 190, fraction: .3 }];
  const oppositeOffset = mirroredStartOffset(0, 350, anchors);
  const plan = { ...DEFAULT_PLAN, lane: 0 };
  const session = buildDistanceSession(plan, 200, 3, true, { oppositeOffset });
  assert.deepEqual(session.rows.map(r => [r.start, r.finish, r.walkDirection * r.walkDistance]), [
    [0, 200, 0], [190, 40, -10], [0, 200, -40],
  ]);
  assert.deepEqual(session.reference, { opposite: true, delta: 10 });
});

test('the shape has parallel long straights and round ends rather than elliptical sides', () => {
  const unrotate = point => {
    const dx = point.x - TRACK_SHAPE.centerX; const dy = point.y - TRACK_SHAPE.centerY;
    return { x: dx * Math.cos(TRACK_SHAPE.rotation) + dy * Math.sin(TRACK_SHAPE.rotation),
      y: -dx * Math.sin(TRACK_SHAPE.rotation) + dy * Math.cos(TRACK_SHAPE.rotation) };
  };
  TRACES.forEach((trace, lane) => {
    const radius = TRACK_METERS.radii[lane] * MAP_SCALE;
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

test('the old upper-right default moves to the upper left unless it was measured', () => {
  for (const [lane, fraction] of [0.3188810795580519, 0.3175997688434298, 0.31636525697808193].entries()) {
    const old = [{ distance: 0, fraction, measured: false }];
    assert.deepEqual(upgradeDefaultAnchors(old, lane), defaultAnchors(lane));
    const measured = [{ distance: 0, fraction, measured: true }];
    assert.equal(upgradeDefaultAnchors(measured, lane), measured);
  }
});

test('updating the outline keeps old corner shortcuts, dragged offsets and physical marks', () => {
  const oldLeft = [.6811189204419521, .682400231156568, .6836347430219194];
  const oldCorners = [[223.2, 0, 48.2, 175], [226.8, 0, 48.3, 178.5], [230.3, 0, 48.3, 182]];
  for (const [lane, fraction] of oldLeft.entries()) {
    const old = [{ distance: 0, fraction, measured: false }];
    const anchors = defaultAnchors(lane);
    assert.deepEqual(upgradeDefaultAnchors(old, lane), anchors);
    const corners = cornerStations(lane, LAP_LENGTHS[lane], anchors);
    for (const [corner, start] of oldCorners[lane].entries()) {
      assert.deepEqual(upgradeOffsetStart(old, lane, start), { anchors, start: corners[corner] });
    }
    assert.deepEqual(upgradeOffsetStart(old, lane, 77), { anchors, start: 77 });
    const measured = [{ ...old[0], measured: true }];
    assert.equal(upgradeOffsetStart(measured, lane, 77).anchors, measured);
    const multiple = [...old, { distance: 77, fraction: .91, measured: true }];
    assert.equal(upgradeOffsetStart(multiple, lane, 77).anchors, multiple);
  }
});

test('origin upgrade preserves measured and custom references', () => {
  for (const [lane, fraction] of [0.3994449334216732, 0.3987715572167465, 0.3980419606553658].entries()) {
    assert.deepEqual(upgradeDefaultAnchors([{ distance: 0, fraction, measured: false }], lane), defaultAnchors(lane));
    const measuredOrigin = [{ distance: 0, fraction, measured: true }];
    assert.equal(upgradeDefaultAnchors(measuredOrigin, lane), measuredOrigin);
  }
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
  assert.equal(describeTrackPoint(0, 0, 350, defaultAnchors(0)), 'Esquina superior izquierda');
});

test('the runner stays off the lane while its leader points to the original position', () => {
  for (const [width, height, expanded] of [[277, 400], [320, 410], [390, 640, true], [850, 660], [1200, 700, true]]) {
    const [left, top, w, h] = expanded ? [90, 30, 940, 1280] : [0, 0, 1148, 1393];
    const scale = Math.min(width / w, height / h);
    const local = ({ x, y }) => ({ x: (x - left) * scale + (width - w * scale) / 2, y: (y - top) * scale + (height - h * scale) / 2 });
    const middle = TRACES[1].points.map(local);
    const rim = (TRACK_METERS.outerRadius - TRACK_METERS.radii[1]) * MAP_SCALE * scale;
    const margin = Math.max(11, rim + 3);
    const boxes = middle.filter((_, i) => i % 9 === 0).map(p => ({
      x: p.x - margin, y: p.y - margin, width: 2 * margin, height: 2 * margin,
    }));
    for (const trace of TRACES) {
      for (let i = 0; i < 120; i++) {
        const anchor = local(pointAtFraction(trace, i / 120));
        const a = pointAtFraction(trace, (i - .1) / 120);
        const b = pointAtFraction(trace, (i + .1) / 120);
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const tag = layoutStart(anchor, { x: (a.y - b.y) / length, y: (b.x - a.x) / length }, width, height, 106, boxes);
        assert.ok(tag.x >= 6 && tag.x + tag.width <= width - 6);
        assert.ok(tag.y >= 6 && tag.y + tag.height <= height - 6);
        assert.ok(Math.hypot(anchor.x - tag.icon.x, anchor.y - tag.icon.y) >= 43.99);
        for (const p of middle) {
          const dx = Math.max(tag.x - p.x, 0, p.x - tag.x - tag.width);
          const dy = Math.max(tag.y - p.y, 0, p.y - tag.y - tag.height);
          assert.ok(Math.hypot(dx, dy) >= rim, `runner overlaps lane at ${width}px, station ${i}/120`);
        }
      }
    }
  }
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
  assert.deepEqual(kilometerStops(0, 357, 1, 999), [{ kilometer: 0.999, station: 285, travel: 999 }]);
});

test('fractional kilometer finishes retain the exact distance and clock', () => {
  const stops = kilometerStops(0, 350, 1, 7500);
  assert.equal(stops.length, 8);
  assert.deepEqual(stops.at(-1), { kilometer: 7.5, travel: 7500, station: 150 });
  const finish = groupKilometerStops(stops, 350).find(stop => stop.kilometers.includes(7.5));
  assert.deepEqual(finish.kilometers, [4, 7.5]);
  assert.equal(markerNumber(finish, 1, 350), 'M+');
  assert.equal(markerNumber(groupKilometerStops(stops.slice(-1), 350)[0], 1, 350), 'M');
  assert.deepEqual(kilometerLabel(7.5, 350, 300, true), { title: 'Meta · 7.5 km', lines: ['21 vueltas + 150 m', 'Tiempo 37 min 30 s'] });
  assert.equal(kilometerStops(0, 357, 1, 21097.5).at(-1).kilometer, 21.0975);
});

test('kilometer labels show the correct clock and lap count even at a shared station', () => {
  assert.deepEqual(kilometerLabel(1, 350, 210, true), { title: 'Km 1', lines: ['2 vueltas + 300 m', 'Tiempo 3 min 30 s'] });
  assert.deepEqual(kilometerLabel(8, 350, 210, true), { title: 'Km 8', lines: ['22 vueltas + 300 m', 'Tiempo 28 min'] });
  assert.deepEqual(kilometerLabel(7, 350, 210, false), { title: 'Km 7', lines: ['20 vueltas completas'] });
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

test('training finishes match the kilometer breakdown and show the current repetition time', () => {
  const finish = { kind: 'finish', finishes: [1] };
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    const { rows } = buildDistanceSession({ ...DEFAULT_PLAN, lane, target: { mode: 'pace', pace: '4:39' } }, 1000, 2, true);
    const lines = ['2 vueltas + ' + (1000 - 2 * length) + ' m', 'Tiempo 4 min 39 s'];
    assert.deepEqual(kilometerLabel(1, length, 279, true).lines, lines);
    assert.deepEqual(checkpointLabel(finish, rows[0], false, true, length), { title: 'Meta · 1,000 m', lines });
    assert.deepEqual(checkpointLabel(finish, rows[0], false, false, length).lines, [lines[0]]);
    assert.deepEqual(checkpointLabel(finish, rows[0], true, true, length), { title: 'Meta · Rep. 1', lines });
    const shared = { ...finish, finishes: [1, 2] };
    assert.deepEqual(checkpointLabel(shared, rows[1], true, true, length), { title: 'Meta · 2 reps.', lines });
  }
});

test('training labels handle short distances, fractional finishes and whole laps without repeating meters', () => {
  const start = { kind: 'start', starts: [1] };
  const finish = { kind: 'finish', finishes: [1] };
  const label = distance => checkpointLabel(finish, { distance, index: 0, seconds: 49.5 }, false, true, 350);
  assert.deepEqual(checkpointLabel(start, { index: 0 }, false, true, 350), { title: 'Salida', lines: ['0 s'] });
  assert.deepEqual(label(200), { title: 'Meta · 200 m', lines: ['Tiempo 49.5 s'] });
  assert.deepEqual(label(350).lines, ['1 vuelta completa', 'Tiempo 49.5 s']);
  assert.deepEqual(label(400.5).lines, ['1 vuelta + 50.5 m', 'Tiempo 49.5 s']);
  assert.deepEqual(label(700).lines, ['2 vueltas completas', 'Tiempo 49.5 s']);
});

test('cues explain the last stretch relative to the start of that repeat', () => {
  assert.equal(finishCue(1000, 350), '2 vueltas + 300 m. Detente 50 m antes de volver a tu salida.');
  assert.equal(finishCue(400, 357), 'Da 1 vuelta y corre 43 m más.');
  assert.equal(finishCue(728, 364), '2 vueltas completas. Termina donde saliste.');
  assert.equal(finishCue(349.9, 350), 'Termina 0.1 m antes de completar la vuelta.');
});

test('the green tag matches the lap time and does not imply an extra lap for a short repeat', () => {
  const row = { seconds: 210, distance: 1000 };
  assert.deepEqual(LAP_LENGTHS.map(length => startTimeLabel(row, length, false, true)),
    ['1 min 13.5 s / vuelta', '1 min 15 s / vuelta', '1 min 16.4 s / vuelta']);
  assert.equal(startTimeLabel(row, 350, false, false), '');
  const short = { seconds: 40, distance: 200 };
  assert.equal(startTimeLabel(short, 350, false, true), '0 s');
  assert.equal(startTimeLabel(short, 350, true, true), '1 min 10 s / vuelta');
  assert.equal(startTimeLabel({ seconds: 73.5, distance: 350 }, 350, false, true), '0 s');
});

test('dragging any repeat keeps its finish, elapsed time and walk connected in all three lanes', () => {
  for (const [lane, length] of LAP_LENGTHS.entries()) {
    const anchors = defaultAnchors(lane);
    for (const distance of [100, 200, 400, 1000, length, 1600.5]) {
      for (const walkMode of [null, 'auto', 'nearest', 'origin', 'forward']) {
        const build = start => buildDistanceSession({ ...DEFAULT_PLAN, lane, start }, distance, 5,
          !!walkMode, { walkMode, walkLimit: 75 });
        const original = build(75);
        for (const { index, seconds } of original.rows) {
          for (const station of [0, 13.4, length / 2, length - .1]) {
            const start = initialFromRunStart(original, index, station, anchors);
            const session = build(start);
            const row = session.rows[index];
            assert.ok(Math.abs(row.start - station) < 1e-7);
            assert.ok(Math.abs(row.finish - ((station + distance) % length)) < 1e-7);
            assert.equal(row.seconds, seconds);
            if (index) assert.equal(session.rows[index - 1].next, row.start);
          }
        }
      }
    }
  }
});

test('dragging an automatic cycle preserves offsets on an asymmetric track', () => {
  const anchors = [{ distance: 0, fraction: 0 }, { distance: 165, fraction: .5 }];
  const build = start => buildDistanceSession({ ...DEFAULT_PLAN, start }, 600, 6, true,
    { walkMode: 'auto', walkLimit: 5, oppositeOffset: mirroredStartOffset(start, 357, anchors) });
  const session = build(137);
  for (const { index } of session.rows) {
    const moved = build(initialFromRunStart(session, index, 15, anchors));
    assert.equal(moved.rows[index].start, 15);
    assert.equal(moved.walk.distance, 25);
  }
});

test('dragging an opposite start uses measured arcs instead of assuming a symmetric lane', () => {
  const anchors = [{ distance: 0, fraction: 0 }, { distance: 165, fraction: .5 }];
  const build = start => buildDistanceSession({ ...DEFAULT_PLAN, lane: 0, start }, 200, 2, true,
    { oppositeOffset: mirroredStartOffset(start, 350, anchors) });
  const original = build(0);
  assert.equal(original.rows[1].start, 165);
  const start = initialFromRunStart(original, 1, 210, anchors);
  assert.ok(Math.abs(start - 45 * 165 / 185) < 1e-7);
  assert.ok(Math.abs(build(start).rows[1].start - 210) < 1e-7);
});

test('a finish leader takes a clear route around the start label on small screens', () => {
  const box = { x: 50, y: 40, width: 100, height: 50 };
  const start = { x: 10, y: 70 };
  const end = { x: 190, y: 70 };
  const path = labelLeader(start, end, box);
  assert.equal(path.length, 3);
  assert.ok(path[0].x < 50 && path[1].x > 150);
  assert.equal(path[0].y, path[1].y);
  assert.ok(path[0].y > 90 || path[0].y < 40);
  assert.deepEqual(path.at(-1), end);
  const clear = { x: 40, y: 40 };
  assert.deepEqual(labelLeader(start, clear, box), [clear]);
});

test('the 2 km target and lap duration use elapsed units, not the per-km pace', () => {
  const { rows, length } = buildDistanceSession({ ...DEFAULT_PLAN, lane: 2, target: { mode: 'pace', pace: '2:39' } }, 2000, 1);
  const [row] = rows;
  assert.equal(row.pace, 159);
  assert.equal(startTimeLabel(row, length, false, true), '57.9 s / vuelta');
  assert.deepEqual(checkpointLabel({ kind: 'finish', finishes: [1] }, row, false, true, length), {
    title: 'Meta · 2,000 m', lines: ['5 vueltas + 180 m', 'Tiempo 5 min 18 s'],
  });
});

test('elapsed time rounds tenths before separating minutes and seconds', () => {
  assert.equal(formatElapsed(0), '0 s');
  assert.equal(formatElapsed(59.91), '59.9 s');
  assert.equal(formatElapsed(59.96), '1 min');
  assert.equal(formatElapsed(60.1), '1 min 0.1 s');
  assert.equal(formatElapsed(3601.3), '60 min 1.3 s');
});
