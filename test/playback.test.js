import test from 'node:test';
import assert from 'node:assert/strict';
import { advancePlayback, advanceCalculatorPlayback, calculatorPosition } from '../playback.js';
import { DEFAULT_PLAN, buildDistanceSession } from '../core.js';

test('short calculator routes stay visible for four seconds and stop exactly at the goal', () => {
  let distance = 0;
  for (let step = 0; step < 15; step++) distance = advancePlayback(distance, 0.25, 100, 'calculator');
  assert.equal(distance, 93.75);
  distance = advancePlayback(distance, 0.25, 100, 'calculator');
  assert.equal(distance, 100);
  assert.equal(advancePlayback(distance, 0.25, 100, 'calculator'), 100);
});

test('kilometer playback retains 1 km per five seconds without advancing while paused', () => {
  let distance = 0;
  for (let step = 0; step < 20; step++) distance = advancePlayback(distance, 0.25, 5000, 'km');
  assert.equal(distance, 1000);
  assert.equal(advancePlayback(distance, 0, 5000, 'km'), distance);
  assert.equal(advancePlayback(4980, 0.25, 5000, 'km'), 5000);
});

test('a delayed frame cannot skip a large part of the route', () => {
  assert.equal(advancePlayback(0, 10, 1000, 'calculator'), 50);
  assert.equal(advancePlayback(0, -1, 1000, 'calculator'), 0);
});

test('two 300 m runs have exactly one 57 m walk and no extra steps at either end', () => {
  const session = buildDistanceSession(DEFAULT_PLAN, 300, 2, true);
  for (const [travel, number, walking, run, station] of [
    [0, 1, false, 0, 0], [28, 1, false, 28, 28], [300, 2, true, 300, 300],
    [340, 2, true, 300, 340], [357, 2, false, 300, 0], [657, 2, false, 600, 300],
  ]) {
    const position = calculatorPosition(session, travel);
    assert.equal(position.row.index + 1, number);
    assert.equal(position.walking, walking);
    assert.equal(position.runDistance, run);
    assert.equal(position.station, station);
    assert.equal(advanceCalculatorPlayback(session, travel, 0), travel);
  }
});

test('moving the runner moves both starts and never adds an initial walk', () => {
  for (const start of [0, 75, 75.4, 175, 325]) {
    const plan = { ...DEFAULT_PLAN, lane: 0, start };
    for (const distance of [1, 100, 150, 175, 200, 300, 350, 400]) {
      const session = buildDistanceSession(plan, distance, 1, true);
      assert.equal(session.walk, null);
      assert.equal(session.rows[0].start, start);
      assert.equal(session.rows[0].origin, start);
      assert.equal(session.rows[0].walkDistance, 0);
      assert.ok(Math.abs(calculatorPosition(session, 0).station - start) < 1e-7);
      assert.equal(calculatorPosition(session, 0).walking, false);
      assert.equal(calculatorPosition(session, distance).station, session.rows[0].finish);
      assert.deepEqual(session.reference, buildDistanceSession({ ...plan, start: 0 }, distance, 1, true).reference);
    }
    const repeats = buildDistanceSession(plan, 200, 2, true);
    assert.equal(repeats.rows[1].walkDirection, -1);
    assert.ok(Math.abs(repeats.rows[1].walkDistance - 25) < 1e-7);
    assert.ok(Math.abs(calculatorPosition(repeats, 225).station - (start + 175) % 350) < 1e-7);
  }
});

test('a backward walk reverses only the transition between two runs', () => {
  const session = buildDistanceSession({ ...DEFAULT_PLAN, lane: 0 }, 200, 2, true);
  for (const [travel, station, runDistance, walking] of [
    [0, 0, 0, false], [200, 200, 200, true], [210, 190, 200, true], [225, 175, 200, false],
    [235, 185, 210, false], [425, 25, 400, false],
  ]) {
    const state = calculatorPosition(session, travel);
    assert.equal(state.station, station);
    assert.equal(state.walking, walking);
    assert.equal(state.runDistance, runDistance);
  }
});

test('playback visits every run and every needed walk, even for fractional distances', () => {
  for (const meters of [1, 142.7, 178.5, 200, 300, 400, 600, 800, 9999.9]) {
    for (const optimize of [true, false]) {
      const session = buildDistanceSession({ ...DEFAULT_PLAN, start: 356.9 }, meters, 50, optimize);
      const total = session.workDistance + (session.walk?.distance ?? 0);
      const phases = new Set();
      let travel = 0;
      for (let i = 0; i < 1500 && travel < total; i++) {
        const { row, walking, runDistance } = calculatorPosition(session, travel);
        phases.add(row.index + (walking ? 'walk' : 'run'));
        assert.ok(runDistance <= session.workDistance + 1e-7);
        const next = advanceCalculatorPlayback(session, travel, 0.1);
        assert.ok(next > travel && next <= total);
        travel = next;
      }
      assert.equal(travel, total);
      for (const row of session.rows) {
        assert.ok(phases.has(row.index + 'run'));
        assert.equal(phases.has(row.index + 'walk'), row.walkDistance > 0);
      }
      const end = calculatorPosition(session, travel);
      assert.ok(Math.abs(end.runDistance - session.workDistance) < 1e-7);
      assert.ok(Math.abs(end.station - session.rows.at(-1).finish) < 1e-7);
    }
  }
});
