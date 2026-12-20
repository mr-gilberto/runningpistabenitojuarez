import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFavorites, persistSession } from '../persistence.js';

function browser() {
  const writes = [];
  const navigations = [];
  return {
    writes, navigations,
    localStorage: { setItem: (...args) => writes.push(args) },
    location: { hash: '#session=shared', pathname: '/running/', search: '?theme=light' },
    history: { replaceState: (...args) => navigations.push(args) },
  };
}

test('saving removes the shared snapshot only after storing the current session', () => {
  const runtime = browser();
  assert.equal(persistSession(runtime, 'session', { version: 1 }), true);
  assert.deepEqual(runtime.writes, [['session', '{"version":1}']]);
  assert.deepEqual(runtime.navigations, [[null, '', '/running/?theme=light']]);
});

test('a failed write or blocked storage getter preserves the shared link', () => {
  for (const getterBlocked of [false, true]) {
    const runtime = browser();
    if (getterBlocked) Object.defineProperty(runtime, 'localStorage', { get() { throw new Error('blocked'); } });
    else runtime.localStorage.setItem = () => { throw new Error('quota'); };
    assert.equal(persistSession(runtime, 'session', {}), false);
    assert.deepEqual(runtime.navigations, []);
  }
});

test('saving succeeds even when history cannot remove a shared snapshot', () => {
  const runtime = browser();
  runtime.history.replaceState = () => { throw new Error('blocked'); };
  assert.equal(persistSession(runtime, 'session', {}), true);
  assert.equal(runtime.writes.length, 1);
});

test('saving without a shared snapshot does not change the URL', () => {
  const runtime = browser();
  runtime.location.hash = '#details';
  assert.equal(persistSession(runtime, 'session', {}), true);
  assert.deepEqual(runtime.navigations, []);
});

test('legacy favorites gain defaults and reordered or equivalent inputs load only once', () => {
  const runtime = browser();
  const race = { view: 'times', method: 'mcmillan', distance: '5', input: 'time', value: '25:00', target: '10' };
  const pace = { view: 'pace', mode: 'time', distance: '5', time: '25:00', pace: '5:00' };
  const entries = [
    race, { ...race, options: { pins: [15, 3, 3], age: '40' } },
    { ...race, method: 'daniels', options: { score: 'wrong' } },
    pace, { ...Object.fromEntries(Object.entries(pace).reverse()), distance: '5,0' },
    { ...pace, mode: 'pace' },
  ];
  runtime.localStorage.getItem = () => JSON.stringify(entries);
  const saved = loadFavorites(runtime);
  assert.deepEqual(saved, [
    { ...race, options: { step: 0, pins: [3, 15], imperial: false, profile: 'endurance_monster' } },
    pace, { ...pace, mode: 'pace' },
  ]);
});
