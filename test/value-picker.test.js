import test from 'node:test';
import assert from 'node:assert/strict';
import { pickerColumns, pickerText, pickerValue, stepPicker, wheelText } from '../value-picker.js';

test('manual entry shares clock shortcuts, units and decimal separators with the original fields', () => {
  for (const [kind, raw, value, display] of [
    ['pace', '530', 330, '5:30'],
    ['rhythm', '530', 330, '5:30'],
    ['clock', '130', 90, '1:30'],
    ['seconds', '130', 130, '130'],
    ['time', '13000', 5400, '1:30:00'],
    ['time', '1:02:03.125', 3723.125, '1:02:03.125'],
    ['distance', '21,0975', 21097.5, '21.0975'],
    ['meters', '357,5', 357.5, '357.5'],
    ['count', '8', 8, '8'],
  ]) {
    assert.equal(pickerValue(kind, raw), value);
    assert.equal(pickerText(kind, value), display);
    assert.equal(wheelText(kind, pickerColumns(kind, value)), display);
  }
});

test('wheel adjustments preserve fractional seconds and meters in unchanged columns', () => {
  const pace = pickerColumns('pace', 169.5);
  assert.deepEqual(pace.map(col => col.part), [2, 49.5]);
  pace[0].part++;
  assert.equal(wheelText('pace', pace), '3:49.5');
  const distance = pickerColumns('distance', 21097.5);
  distance[0].part++;
  assert.equal(wheelText('distance', distance), '22.0975');
  const clock = pickerColumns('clock', 90);
  clock[0].part = 1;
  assert.equal(wheelText('clock', clock), '61:30');
  assert.equal(wheelText('seconds', clock), '3690');
  assert.equal(wheelText('time', clock), '1:01:30');
});

test('the picker rejects invalid values and respects training limits', () => {
  for (const [kind, invalid] of Object.entries({
    count: ['0', '1.5', '51'], meters: ['0.9', '400.55', '10000.1'],
    rhythm: ['0:00', '100:00', '5:60'], clock: ['600:01', '0:00'],
    seconds: ['0.09', '36001'], time: ['0:00', '1:60:00'],
    distance: ['0', '0.00001'], pace: ['0:00', '5:60'],
  })) {
    for (const raw of ['', '-1', 'abc', ...invalid]) assert.ok(Number.isNaN(pickerValue(kind, raw)), kind + ' ' + raw);
  }
  assert.equal(pickerValue('meters', '10000'), 10000);
  assert.equal(pickerValue('clock', '600:00'), 36000);
  assert.equal(pickerValue('count', '50'), 50);
});

test('manual adjustments use the existing field units, shortcuts and limits', () => {
  assert.equal(stepPicker('rhythm', '530', -10), '5:20');
  assert.equal(stepPicker('pace', '5:59', 1), '6:00');
  assert.equal(stepPicker('clock', '130', 60), '2:30');
  assert.equal(stepPicker('seconds', '130', 60), '190');
  assert.equal(stepPicker('time', '59:59', 1), '1:00:00');
  assert.equal(stepPicker('distance', '21,0975', -0.1), '20.9975');
  assert.equal(stepPicker('meters', '9999.5', 50), '10000');
  assert.equal(stepPicker('count', '2', -1), '1');
  assert.equal(stepPicker('count', '50', 1), null);
  assert.equal(stepPicker('meters', '1', -50), null);
  assert.equal(stepPicker('seconds', '36000', 1), null);
  assert.equal(stepPicker('rhythm', '99:59', 1), null);
  assert.equal(stepPicker('time', '', 60), null);
});

test('race distance wheels and manual steps preserve six decimals and support ultra distances', () => {
  const kind = 'raceDistance';
  const columns = pickerColumns(kind, pickerValue(kind, '159,123456'));
  assert.deepEqual(columns.map(col => col.part), [159, 123.456]);
  assert.equal(columns[0].max, 160);
  columns[0].part++;
  assert.equal(wheelText(kind, columns), '160.123456');
  assert.equal(stepPicker(kind, '159.123456', 1), '160.123456');
  assert.equal(stepPicker(kind, '21.0975', -0.1), '20.9975');
  assert.equal(stepPicker(kind, '0.1', -0.1), null);
  assert.equal(stepPicker(kind, '', 1), null);
  assert.ok(Number.isNaN(pickerValue(kind, '0.1234567')));
});
