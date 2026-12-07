import test from 'node:test';
import assert from 'node:assert/strict';
import { readPreferences } from '../preferences.js';

test('existing sessions get distance lookup without changing their first block', () => {
  const preferences = readPreferences(undefined, 800);
  assert.equal(preferences.distance, 800);
  assert.equal(preferences.view, 'distance');
  assert.equal(preferences.showTicks, true);
});

test('remembered lookup survives serialization separately from workout distance', () => {
  const saved = { distance: 650, view: 'km', showTicks: false, markerFilter: 'both', kilometers: 3000, customDistances: [125] };
  const restored = readPreferences(JSON.parse(JSON.stringify(readPreferences(saved))), 400);
  assert.deepEqual(restored, { ...saved, customDistances: [650, 125] });
  assert.equal(readPreferences({ ...saved, view: 'one' }).view, 'all');
});

test('custom shortcuts are valid, unique and limited to three, with current distance first', () => {
  const preferences = readPreferences({ distance: 750, customDistances: [125, 125, 100, 650, 850, -2, '800'] });
  assert.deepEqual(preferences.customDistances, [750, 125, 650]);
});

test('invalid preferences in stored data or shared links fall back safely', () => {
  const preferences = readPreferences({ distance: Infinity, view: 'unknown', showTicks: 'false', markerFilter: null, kilometers: -1, customDistances: {} }, 200);
  assert.deepEqual(preferences, { distance: 200, view: 'distance', showTicks: true, markerFilter: 'finishes', kilometers: 5000, customDistances: [] });
  assert.equal(readPreferences(null, NaN).distance, 100);
});
