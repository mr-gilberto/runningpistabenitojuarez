import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, buildDistanceSession, formatPace, formatTime, lookupTarget } from '../core.js';
import { readPreferences } from '../preferences.js';

test('40 seconds per 200 m is 3:20 per km and walking time is excluded', () => {
  const target = lookupTarget('seconds', '40');
  const result = buildDistanceSession({ ...DEFAULT_PLAN, target }, 200, 4, true);
  assert.equal(formatPace(result.rows[0].pace), '3:20 /km');
  assert.equal(formatTime(result.targetSeconds), '2:40');
  assert.equal(result.walk.distance, 64.5);
  const withWalk = buildDistanceSession({ ...DEFAULT_PLAN, target }, 300, 2, true);
  assert.equal(withWalk.walk.distance, 57);
  assert.equal(withWalk.targetSeconds, 80);
  const shorter = buildDistanceSession({ ...DEFAULT_PLAN, target }, 100, 4);
  assert.equal(formatPace(shorter.rows[0].pace), '6:40 /km');
  assert.equal(shorter.targetSeconds, result.targetSeconds);
});

test('pace stays fixed when meters change and accepts numeric phone keyboards', () => {
  for (const entry of ['5:30', '530', '5.30', '5,30']) {
    const target = lookupTarget('pace', entry);
    const plan = { ...DEFAULT_PLAN, target };
    assert.equal(buildDistanceSession(plan, 200, 4).rows[0].seconds, 66);
    assert.equal(buildDistanceSession(plan, 350, 4).rows[0].seconds, 115.5);
  }
  assert.equal(lookupTarget('pace', '5').pace, '5:00');
  assert.equal(lookupTarget('pace', '1030').pace, '10:30');
  assert.equal(lookupTarget('seconds', '40.5').seconds, 40.5);
});

test('clock and seconds inputs distinguish compact minutes from total seconds', () => {
  for (const [input, expected] of [['5:', 300], ['5:3', 303], ['530', 330], ['90', 90],
    ['130', 90], ['1030', 630], ['113,5', 73.5], ['60000', 36000]]) {
    const target = lookupTarget('clock', input);
    assert.equal(target.mode, 'seconds');
    assert.equal(target.seconds, expected);
  }
  assert.equal(lookupTarget('seconds', '530').seconds, 530);
  assert.equal(lookupTarget('pace', '5:').pace, '5:00');
  assert.equal(lookupTarget('pace', '5:3').pace, '5:03');
  for (const input of ['0:', '5:60', '60001', '5::', '1e2']) assert.throws(() => lookupTarget('clock', input));
});

test('invalid lookups fail without invalidating the route or the previous workout', () => {
  for (const entry of ['', '0', '5:60', '460', '0:00', '5::3', 'abc']) assert.throws(() => lookupTarget('pace', entry));
  for (const entry of ['', '0', '-1', 'NaN', '36001']) assert.throws(() => lookupTarget('seconds', entry));
  const restored = readPreferences({ distance: 250, optimize: true, lookup: { mode: 'pace', pace: '5:99' } });
  assert.equal(restored.distance, 250);
  assert.equal(restored.optimize, true);
  assert.equal(restored.lookup, undefined);
});

test('remember the selected conversion independently from the plan', () => {
  for (const lookup of [lookupTarget('pace', '4:30'), lookupTarget('seconds', '40')]) {
    const saved = readPreferences({ distance: 200, distanceCount: 4, lookup });
    assert.deepEqual(readPreferences(JSON.parse(JSON.stringify(saved))).lookup, lookup);
  }
});
