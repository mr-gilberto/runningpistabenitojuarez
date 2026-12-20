import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, formatTime } from '../core.js';
import { usePlanner } from '../planner.js';

function browser(saved = null, hash = '') {
  return {
    location: { hash, pathname: '/', search: '' },
    localStorage: {
      getItem() { return saved; },
      setItem(key, data) { saved = data; },
    },
    history: { replaceState() {} },
  };
}

test('a new browser opens the worked example and an existing plan keeps its inputs', () => {
  const fresh = usePlanner(browser(), assert.fail);
  assert.equal(fresh.length.value, 350);
  assert.equal(fresh.lapSeconds.value, 73.5);
  assert.equal(fresh.totalMeters.value, 1000);
  const old = { version: 1, plan: DEFAULT_PLAN, preferences: { distance: 200, distanceCount: 4 } };
  const saved = usePlanner(browser(JSON.stringify(old)), assert.fail);
  assert.equal(saved.length.value, 357);
  assert.equal(saved.paceValue.value, '5:00');
  assert.equal(saved.totalMeters.value, 800);
  assert.equal(saved.totalSeconds.value, 240);
});

test('continuous km and repetitions share the pace and have independent distances and clocks', () => {
  const app = usePlanner(browser(), assert.fail);
  app.setCount(3);
  app.prefs.value.optimize = true;
  assert.equal(app.totalSeconds.value, 630);
  assert.equal(app.splits.value.at(-1).elapsed, 210);
  app.changeView('km');
  app.prefs.value.kilometers = 2000;
  assert.equal(app.totalMeters.value, 2000);
  assert.equal(app.splits.value.at(-1).elapsed, 420);
  assert.equal(app.splits.value.length, 6);
  app.editTarget('pace', '400');
  app.finishTarget();
  assert.equal(app.totalSeconds.value, 480);
  app.changeView('all');
  assert.equal(app.paceValue.value, '4:00');
  assert.equal(app.totalSeconds.value, 720);
  assert.equal(app.splits.value.at(-1).elapsed, 240);
});

test('lane, time, distance and position stay consistent in a shared link', () => {
  const app = usePlanner(browser(), assert.fail);
  app.chooseLane(2);
  app.setStart(13.5);
  app.editTarget('seconds', '180');
  app.finishTarget();
  app.setDistance(900);
  assert.equal(app.paceValue.value, '3:20');
  assert.equal(app.splits.value[1].at, 728);
  const hash = '#session=' + encodeURIComponent(JSON.stringify(app.snapshot()));
  const copy = usePlanner(browser(null, hash), () => {});
  assert.equal(copy.state.plan.start, 13.5);
  assert.equal(copy.length.value, 364);
  assert.equal(copy.secondsValue.value, 180);
  assert.equal(formatTime(copy.lapSeconds.value), '1:12.8');
  assert.deepEqual(copy.splits.value, app.splits.value);
});

test('an unfinished input hides the old times without corrupting the saved target', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.editTarget('pace', '5:30');
  app.editTarget('pace', '5:');
  assert.equal(app.validTime.value, false);
  assert.equal(app.splits.value.length, 0);
  app.setDistance(800);
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.paceValue.value, '5:30');
  assert.equal(restored.totalSeconds.value, 264);
  restored.setDistance(800.11);
  assert.equal(restored.validRoute.value, false);
  restored.setDistance(800.1);
  assert.equal(restored.validRoute.value, true);
  restored.setCount(0);
  assert.equal(restored.validTime.value, false);
});
