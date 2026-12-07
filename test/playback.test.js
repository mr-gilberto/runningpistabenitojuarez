import test from 'node:test';
import assert from 'node:assert/strict';
import { advancePlayback } from '../playback.js';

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
