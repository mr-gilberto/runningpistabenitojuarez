import test from 'node:test';
import assert from 'node:assert/strict';
import { readRecents, recentWorkouts, describeWorkout } from '../recent-workouts.js';

const make = distance => ({
  lane: 0, start: 0, lookup: { mode: 'pace', pace: '4:00' },
  view: 'all', distance, distanceCount: 4, optimize: false,
});

test('quick edits form one workout while a pause or another distance choice starts a new one', () => {
  let now = 0;
  const history = recentWorkouts([], null, () => now);
  history.update(make(400), 'preset');
  now += 500;
  history.update({ ...make(400), distanceCount: 8 }, 'count');
  assert.equal(history.items.length, 0);
  history.update(make(600), 'preset');
  assert.deepEqual(history.items.map(item => item.distanceCount), [8]);
  now += 3000;
  history.update(make(650));
  assert.deepEqual(history.items.map(item => item.distance), [600, 400]);
  history.settle();
  history.update(make(700));
  assert.deepEqual(history.items.map(item => item.distance), [650, 600, 400]);
});

test('switching back and forth keeps the most recent eight distinct alternatives', () => {
  const history = recentWorkouts([], make(100));
  for (let i = 2; i <= 12; i++) history.update(make(i * 100), 'switch');
  assert.deepEqual(history.items.map(item => item.distance), [1100, 1000, 900, 800, 700, 600, 500, 400]);
  for (let i = 0; i < 4; i++) {
    history.update(make(800), 'switch');
    assert.equal(history.items[0].distance, 1200);
    history.update(make(1200), 'switch');
    assert.equal(history.items[0].distance, 800);
    assert.equal(new Set(history.items.map(item => item.distance)).size, 8);
  }
});

test('invalid or duplicated local entries do not prevent recovery of other entries', () => {
  const good = make(400);
  assert.deepEqual(readRecents({}), []);
  assert.deepEqual(readRecents([
    null, { ...good, lane: 4 }, { ...good, start: 350 }, { ...good, distance: 0 },
    { ...good, lookup: { mode: 'pace', pace: '4:85' } }, { ...good, view: 'km', kilometers: -1 },
    good, good,
  ]), [good]);
});

test('the history highlights the field used by the coach and includes its equivalent', () => {
  const entry = make(400);
  const pace = describeWorkout(entry);
  assert.equal(pace.title, '4 × 400 m');
  assert.equal(pace.target, '4:00/km');
  assert.equal(pace.equivalent, '96 s por rep.');
  const fixed = describeWorkout({ ...entry, lookup: { mode: 'seconds', seconds: 90 } });
  assert.equal(fixed.target, '90 s');
  assert.equal(fixed.equivalent, '3:45/km');
});
