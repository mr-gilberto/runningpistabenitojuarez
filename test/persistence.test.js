import test from 'node:test';
import assert from 'node:assert/strict';
import { persistSession } from '../persistence.js';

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
