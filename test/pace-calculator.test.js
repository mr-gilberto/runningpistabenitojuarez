import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePace, paceClock, stepPaceField } from '../pace-calculator.js';
import { formatDuration, lookupTarget } from '../core.js';

test('calculator steps preserve exact distance and adjust clocks in whole seconds', () => {
  assert.equal(stepPaceField('distance', '21,0975', 0.1), '21.1975');
  assert.equal(stepPaceField('distance', '0.3', -0.1), '0.2');
  assert.equal(stepPaceField('time', '59:59.125', 1), '1:00:00');
  assert.equal(stepPaceField('time', '5:', -1), '4:59');
  assert.equal(stepPaceField('pace', '2:49.5', -1), '2:49');
  assert.equal(stepPaceField('time', '1:00:00', -60), '59:00');
  assert.equal(stepPaceField('pace', '500', -1), '4:59');
  assert.equal(stepPaceField('pace', '0:10', -10), null);
  assert.equal(stepPaceField('time', '1:60', 1), null);
  assert.equal(stepPaceField('distance', '', 1), null);
  assert.equal(stepPaceField('distance', '0.1', -0.1), null);
  assert.equal(stepPaceField('distance', '99999.9999', 1), null);
});

test('distance in km and total time yield minutes per kilometer', () => {
  for (const distance of ['0,4', '0.4', '.4']) {
    const { entry } = calculatePace({ mode: 'pace', distance, time: '1:30' });
    assert.equal(entry.pace, '3:45');
    assert.equal(entry.distance, '0.4');
  }
  assert.equal(calculatePace({ mode: 'pace', distance: 5, time: '2500' }).entry.pace, '5:00');
  assert.equal(calculatePace({ mode: 'pace', distance: 10, time: '40' }).entry.pace, '4:00');
});

test('pace and kilometers yield total time, with hours for long efforts', () => {
  assert.equal(calculatePace({ mode: 'time', distance: 1, pace: '500' }).entry.time, '5:00');
  assert.equal(calculatePace({ mode: 'time', distance: 0.35, pace: '3:30' }).entry.time, '1:13.5');
  assert.equal(calculatePace({ mode: 'time', distance: 42.195, pace: '5:00' }).entry.time, '3:30:58.5');
  assert.equal(paceClock(3599.99999, true), '1:00:00');
});

test('duration and pace yield km, with reusable inputs and stable precision', () => {
  for (const time of ['1:30:00', '13000', '90:00']) {
    const { entry } = calculatePace({ mode: 'distance', time, pace: '4:30' });
    assert.equal(entry.distance, '20');
    assert.deepEqual(calculatePace(entry).entry, entry);
  }
  assert.equal(calculatePace({ mode: 'distance', time: '1:45:29.25', pace: '5:00' }).entry.distance, '21.0975');
});

test('blank, zero and invalid clock entries never keep an old result', () => {
  for (const distance of ['', '0', '-1', '1e3', '0,2.3', 'NaN']) {
    assert.equal(calculatePace({ mode: 'time', pace: '5:00', distance }), null);
  }
  for (const time of ['', '0:00', '1:60', '1:70:00', '-1:20', '3:5', 'x']) {
    assert.equal(calculatePace({ mode: 'pace', time, distance: 1, pace: '5:00' }), null);
  }
  assert.equal(calculatePace({ mode: 'distance', time: '1:00', pace: '0:00' }), null);
});

test('repetition times accept both seconds and the displayed clock format', () => {
  assert.equal(formatDuration(59.9), '59.9 s');
  assert.equal(formatDuration(60), '1:00');
  assert.equal(formatDuration(300), '5:00');
  assert.equal(lookupTarget('seconds', '300').seconds, 300);
  assert.equal(lookupTarget('seconds', '5:00').seconds, 300);
  assert.equal(lookupTarget('seconds', '1:13,5').seconds, 73.5);
  assert.throws(() => lookupTarget('seconds', '1:66'));
});
