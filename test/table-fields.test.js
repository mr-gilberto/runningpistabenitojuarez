import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldPatch, nextFieldValue, tableFields } from '../table-fields.js';
import { readTable } from '../track-tables.js';
import { pickerValue, pickerColumns, wheelText } from '../value-picker.js';

test('table controls, shortcuts and wheels all produce valid configurations', () => {
  for (const source of [
    { kind: 'distance' }, { kind: 'distance', group: 'Todas' }, { kind: 'laps' },
    { kind: 'pace' }, { kind: 'series' }, { kind: 'series', compare: true }, { kind: 'goal', goal: 0.4 },
    { kind: 'clock' }, { kind: 'duration' },
  ]) {
    const table = readTable(source);
    for (const field of tableFields(table)) {
      for (const value of [field.value, ...field.presets]) {
        const patch = fieldPatch(table, field, value);
        assert.ok(patch, source.kind + ' ' + field.label + ' ' + value);
        if (!value) continue;
        const columns = pickerColumns(field.kind, pickerValue(field.kind, value));
        assert.deepEqual(fieldPatch(table, field, wheelText(field.kind, columns)), patch);
      }
    }
  }
});

test('editing a preset updates its own field, keeps valid changes and rejects invalid ones', () => {
  const table = readTable({ kind: 'distance', limit: 3000, step: 250 });
  const [interval, end] = tableFields(table);
  assert.equal(nextFieldValue(table, interval, 10), '260');
  assert.deepEqual(fieldPatch(table, interval, '357'), { step: 357 });
  assert.equal(fieldPatch(table, interval, '0'), null);
  assert.equal(fieldPatch(table, end, '10.1'), null);
  assert.equal(fieldPatch(table, end, '2,45').limit, 2450);
  const goal = readTable({ kind: 'goal', goal: 1, at: 300 });
  assert.deepEqual(fieldPatch(goal, tableFields(goal)[0], '400'), { goal: 0.4, at: 120 });
});

test('pace and stopwatch each offer ten editable distances and ten time shortcuts', () => {
  for (const kind of ['pace', 'clock']) {
    const table = readTable({ kind });
    const [distance, time] = tableFields(table);
    for (const field of [distance, time]) {
      assert.equal(field.presets.length, 10);
      assert.equal(new Set(field.presets).size, 10);
    }
    assert.deepEqual(fieldPatch(table, distance, 600), { goal: 0.6 });
    assert.deepEqual(fieldPatch(table, distance, 625), { goal: 0.625 });
    if (kind === 'pace') assert.deepEqual(fieldPatch(table, time, '6:30'), { at: 390 });
  }
});

test('only inputs needed for the main answer come before the lane selector', () => {
  for (const [source, ids] of [
    [{ kind: 'distance', group: 'Todas' }, ['at']],
    [{ kind: 'distance' }, ['step', 'limit']],
    [{ kind: 'pace' }, ['at']],
    [{ kind: 'clock' }, ['at']],
    [{ kind: 'series' }, ['at']],
    [{ kind: 'series', compare: true }, ['at']],
  ]) {
    const primary = tableFields(readTable(source)).filter(field => !field.optional && !field.secondary);
    assert.deepEqual(primary.map(field => field.id), ids);
  }
});
