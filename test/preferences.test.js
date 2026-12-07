import test from 'node:test';
import assert from 'node:assert/strict';
import { readPreferences } from '../preferences.js';

test('new and legacy sessions default to the calculator without changing their distance', () => {
  const preferences = readPreferences(undefined, 800);
  assert.equal(preferences.distance, 800);
  assert.equal(preferences.view, 'all');
  assert.equal(readPreferences().view, 'all');
  assert.equal(preferences.distanceCount, 1);
  assert.equal(preferences.showTicks, true);
});

test('remembered lookup survives serialization separately from workout distance', () => {
  const saved = { distance: 650, distanceCount: 4, view: 'km', showTicks: false, markerFilter: 'both', kilometers: 3000, customDistances: [125] };
  const restored = readPreferences(JSON.parse(JSON.stringify(readPreferences(saved))), 400);
  assert.deepEqual(restored, { ...saved, customDistances: [650, 125] });
  assert.equal(readPreferences({ ...saved, view: 'one' }).view, 'all');
  assert.equal(readPreferences({ ...saved, view: 'distance' }).view, 'distance');
});

test('custom shortcuts are valid, unique and limited to three, with current distance first', () => {
  const preferences = readPreferences({ distance: 750, customDistances: [125, 125, 100, 650, 850, -2, '800'] });
  assert.deepEqual(preferences.customDistances, [750, 125, 650]);
});

test('invalid preferences in stored data or shared links fall back safely', () => {
  const preferences = readPreferences({ distance: Infinity, view: 'unknown', showTicks: 'false', markerFilter: null, kilometers: -1, customDistances: {} }, 200);
  assert.deepEqual(preferences, { distance: 200, distanceCount: 1, view: 'all', showTicks: true, markerFilter: 'finishes', kilometers: 5000, customDistances: [] });
  assert.equal(readPreferences(null, NaN).distance, 100);
});

test('vueltas remain independent from distance when preferences are edited and restored', () => {
  const saved = readPreferences({ distance: 100, distanceCount: 4 });
  assert.equal(readPreferences({ ...saved, distance: 200 }).distanceCount, 4);
  assert.equal(readPreferences(JSON.parse(JSON.stringify(saved))).distanceCount, 4);
  for (const count of [1, 4, 50]) assert.equal(readPreferences({ distanceCount: count }).distanceCount, count);
  for (const count of [0, -1, 51, 1.5, NaN, Infinity, '4', null]) assert.equal(readPreferences({ distanceCount: count }).distanceCount, 1);
});
