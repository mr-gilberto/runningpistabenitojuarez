import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLAN, formatTime } from '../core.js';
import { describeTrackPoint } from '../map.js';
import { usePlanner } from '../planner.js';
import { favoritesKey, storageKey } from '../persistence.js';

function browser(saved = null, hash = '') {
  const records = new Map([[storageKey, saved]]);
  return {
    location: { hash, pathname: '/', search: '' },
    localStorage: {
      getItem(key) { return records.get(key) ?? null; },
      setItem(key, data) { records.set(key, data); },
    },
    history: { replaceState() {} },
  };
}

function openTraining(runtime = browser()) {
  const app = usePlanner(runtime, assert.fail);
  app.changeView('all');
  return app;
}

test('favorites preserve a full workout after edits, history cleanup and reload', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.chooseLane(2);
  app.setStart(278.3);
  app.setDistance(425.5);
  app.setCount(8);
  app.editTarget('seconds', '96');
  app.finishTarget();
  app.prefs.value.optimize = true;
  app.prefs.value.walkLimit = 45;
  app.setWalkMode('origin');
  const entry = app.currentFavorite.value;
  assert.equal(app.toggleFavorite(), true);
  assert.equal(app.isFavorite(entry), true);
  app.setStart(0);
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  app.resetPlan();
  app.clearRecents();
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.recent.value.length, 0);
  assert.deepEqual(copy.favorites.value.map(item => item.entry), [entry]);
  copy.recall(copy.favorites.value[0].entry);
  assert.deepEqual(copy.currentFavorite.value, entry);
  assert.equal(copy.secondsValue.value, 96);
  assert.equal(copy.walkMode.value, 'origin');
  assert.equal(copy.walkLimit.value, 45);
  assert.equal(copy.toggleFavorite(), true);
  assert.equal(usePlanner(runtime, assert.fail).favorites.value.length, 0);
});

test('pace tables and continuous runs can be recalled independently from favorites', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setDistance(400);
  app.editTarget('seconds', '90');
  app.finishTarget();
  app.changeView('km');
  app.prefs.value.kilometers = 3000;
  app.toggleFavorite();
  app.changeView('paces');
  app.selectTable(1);
  app.toggleFavorite();
  app.selectTable(0);
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  app.changeView('all');
  app.setDistance(200);
  const copy = usePlanner(runtime, assert.fail);
  const [table, run] = copy.favorites.value;
  assert.equal(table.target, '4:00/km');
  copy.recall(table.entry);
  assert.equal(copy.paces.value, true);
  assert.equal(copy.table.value.key, '40');
  assert.equal(copy.draft.distance, 200);
  assert.equal(String(copy.shareParams()), 'ritmos=40');
  copy.recall(run.entry);
  assert.equal(copy.km.value, true);
  assert.equal(copy.runMeters.value, 3000);
  assert.equal(copy.totalSeconds.value, 675);
  assert.equal(copy.isFavorite(copy.currentFavorite.value), true);
});

test('favorites from recent calculations stay private and cannot be injected by shared links', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setDistance(400, 'preset');
  app.setDistance(800, 'preset');
  const entry = app.recent.value[0].entry;
  app.toggleFavorite(entry);
  assert.equal(app.draft.distance, 800);
  const snapshot = JSON.parse(app.shareParams().get('session'));
  assert.equal(snapshot.favorites, undefined);
  assert.equal(JSON.parse(runtime.localStorage.getItem(storageKey)).favorites, undefined);
  snapshot.favorites = [{ view: 'paces', key: '40' }];
  runtime.location.hash = '#session=' + encodeURIComponent(JSON.stringify(snapshot));
  const shared = usePlanner(runtime, () => {});
  assert.deepEqual(shared.favorites.value.map(item => item.entry), [entry]);
  assert.equal(JSON.parse(shared.shareParams().get('session')).favorites, undefined);
});

test('favorites ignore damaged entries and keep their state if a save fails', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  const entry = app.currentFavorite.value;
  runtime.localStorage.setItem(favoritesKey, JSON.stringify([null, entry, { view: 'paces', key: 'x' }, entry]));
  app.refreshFavorites();
  assert.deepEqual(app.favorites.value.map(item => item.entry), [entry]);
  app.setDistance('');
  assert.equal(app.toggleFavorite(), false);
  app.setDistance(200);
  runtime.localStorage.setItem = () => { throw new Error('quota'); };
  assert.equal(app.toggleFavorite(), false);
  assert.equal(app.toggleFavorite(entry), false);
  assert.deepEqual(app.favorites.value.map(item => item.entry), [entry]);
});

test('a new browser opens Pace with pace as the result and leaves storage untouched', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  assert.equal(app.calculator.value, true);
  assert.equal(app.paceForm.value.mode, 'pace');
  assert.equal(app.paceForm.value.distance, '1');
  assert.equal(app.paceForm.value.time, '3:30');
  assert.equal(app.paceForm.value.pace, '3:30');
  assert.equal(runtime.localStorage.getItem(storageKey), null);
  assert.equal(app.recent.value.length, 0);
  app.setCalculationField('mode', 'time');
  assert.equal(usePlanner(runtime, assert.fail).paceForm.value.mode, 'time');
});

test('training keeps its worked example and an existing plan keeps its inputs', () => {
  const fresh = openTraining();
  assert.equal(fresh.length.value, 350);
  assert.equal(fresh.lapSeconds.value, 73.5);
  assert.equal(fresh.draft.count, 2);
  assert.equal(fresh.totalMeters.value, 2000);
  assert.equal(fresh.totalSeconds.value, 420);
  assert.equal(fresh.splits.value.at(-1).elapsed, 210);
  const old = { version: 1, plan: DEFAULT_PLAN, preferences: { distance: 200, distanceCount: 4 } };
  const saved = usePlanner(browser(JSON.stringify(old)), assert.fail);
  assert.equal(saved.length.value, 357);
  assert.equal(saved.paceValue.value, '5:00');
  assert.equal(saved.totalMeters.value, 800);
  assert.equal(saved.totalSeconds.value, 240);
});

test('the summary separates repetition, lap and workout times from cumulative checkpoints', () => {
  const app = openTraining();
  app.setCount(2);
  app.setDistance(400);
  app.editTarget('pace', '326');
  app.finishTarget();
  assert.equal(app.paceValue.value, '3:26');
  assert.equal(app.repetitionSummary.value, '1:22.4');
  app.setTimeFormat('seconds');
  assert.equal(app.repetitionSummary.value, '82.4 s');
  assert.equal(formatTime(app.lapSeconds.value), '1:12.1');
  assert.equal(app.totalMeters.value, 800);
  assert.equal(formatTime(app.totalSeconds.value), '2:44.8');
  app.setDistance(1950);
  assert.deepEqual(app.splits.value.map(part => formatTime(part.elapsed)),
    ['1:12.1', '2:24.2', '3:36.3', '4:48.4', '6:00.5', '6:41.7']);
});

test('continuous km and repetitions share the pace and have independent distances and clocks', () => {
  const app = openTraining();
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
  const app = openTraining();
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
  const app = openTraining(runtime);
  app.editTarget('pace', '5:30');
  app.editTarget('pace', '');
  assert.equal(app.validTime.value, false);
  assert.equal(app.splits.value.length, 0);
  app.setDistance(800);
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.paceValue.value, '5:30');
  assert.equal(restored.totalSeconds.value, 528);
  restored.setDistance(800.11);
  assert.equal(restored.validRoute.value, false);
  restored.setDistance(800.1);
  assert.equal(restored.validRoute.value, true);
  restored.setCount(0);
  assert.equal(restored.validTime.value, false);
});

test('training clocks normalize on blur, switch units and keep the last adjusted target fixed', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.editTarget('clock', '5:');
  assert.equal(app.repetitionTime.value, '5:');
  assert.equal(app.validTime.value, true);
  app.finishTarget();
  assert.equal(app.repetitionTime.value, '5:00');
  app.setTimeFormat('seconds');
  assert.equal(app.repetitionTime.value, 300);
  app.adjustTarget('seconds', -1);
  app.setTimeFormat('clock');
  assert.equal(app.repetitionTime.value, '4:59');
  app.setDistance(500);
  assert.equal(app.paceValue.value, '9:58');
  app.adjustTarget('pace', 10);
  app.setDistance(1000);
  assert.equal(app.repetitionTime.value, '10:08');
  assert.equal(usePlanner(runtime, assert.fail).paceValue.value, '10:08');
  app.changeView('km');
  assert.deepEqual(app.targetFields.value.map(field => field.id), ['pace']);
});

test('a clock error waits until blur and the seconds selector can recover the same digits', () => {
  const app = openTraining();
  app.editTarget('clock', '180');
  assert.equal(app.targetError.value, '');
  app.finishTarget();
  assert.ok(app.targetError.value);
  app.setTimeFormat('seconds');
  assert.equal(app.targetError.value, '');
  assert.equal(app.repetitionTime.value, 180);
  app.setTimeFormat('clock');
  assert.equal(app.repetitionTime.value, '3:00');
});

test('training adjustments use whole seconds and stop at target limits', () => {
  const app = openTraining();
  app.setDistance(350);
  assert.equal(app.repetitionTime.value, '1:14');
  assert.equal(app.row.value.seconds, 73.5);
  app.adjustTarget('seconds', 1);
  assert.equal(app.secondsValue.value, 75);
  for (const [id, value, change] of [['seconds', '1', -1], ['seconds', '36000', 1],
    ['pace', '0:01', -1], ['pace', '99:59', 1]]) {
    app.editTarget(id, value);
    app.finishTarget();
    const field = app.targetFields.value.find(item => item.id === id);
    assert.ok(field.adjustments.find(step => step.change === change).disabled);
    const before = app.prefs.value.lookup;
    app.adjustTarget(id, change);
    assert.equal(app.prefs.value.lookup, before);
  }
});

test('pace rounds the result for display and keeps exact time when switching fields', () => {
  const app = usePlanner(browser(), assert.fail);
  app.changeView('pace');
  app.setCalculationField('distance', '2');
  app.setCalculationField('time', '539');
  const result = () => app.calculatorFields.value.find(field => field.result).value;
  assert.equal(result(), '2:50');
  assert.equal(app.calculation.value.pace, 169.5);
  app.setCalculationField('mode', 'time');
  assert.equal(result(), '5:39');
  app.adjustCalculation('pace', 1);
  assert.equal(app.paceForm.value.pace, '2:51');
  assert.equal(result(), '5:42');
});

test('the slider stops at 30 without truncating manual or saved repetitions', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  assert.equal(app.countSliderMax, 30);
  for (const count of [1, 29, 30, 31, 50]) {
    app.setCount(count);
    assert.equal(app.sliderCount.value, Math.min(count, 30));
    assert.equal(app.session.value.rows.length, count);
  }
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.draft.count, 50);
  assert.equal(copy.sliderCount.value, 30);
});

test('new and reset sessions default to two repeats, saved and shared counts take precedence', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setCount(1);
  assert.equal(usePlanner(runtime, assert.fail).draft.count, 1);
  const copy = usePlanner(browser(null, '#' + app.shareParams()), () => {});
  assert.equal(copy.draft.count, 1);
  app.resetPlan();
  assert.equal(app.draft.count, 2);
  assert.equal(app.prefs.value.optimize, false);
});

test('series show all distances on first load and replace only the lane length', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  const distances = [100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1600, 2000, 2500, 3000, 4000];
  app.setDistance(513.4);
  app.setCount(4);
  app.editTarget('seconds', '150');
  for (const lane of [0, 1, 2]) {
    app.chooseLane(lane);
    assert.deepEqual(app.presets.value, [...distances, app.length.value].sort((a, b) => a - b));
    assert.equal(app.row.value.distance, 513.4);
    assert.equal(app.totalSeconds.value, 600);
  }
  const legacy = JSON.parse(runtime.localStorage.getItem(storageKey));
  legacy.preferences.shortcuts = '10K';
  const restored = usePlanner(browser(JSON.stringify(legacy)), assert.fail);
  assert.deepEqual(restored.presets.value, app.presets.value);
  assert.equal(restored.prefs.value.shortcuts, undefined);
  assert.equal(restored.row.value.distance, 513.4);
});

test('distance buttons preserve tenths and clamp to the input bounds', () => {
  const app = openTraining();
  app.setDistance(100.1);
  app.adjustMeters(50);
  assert.equal(app.draft.distance, 150.1);
  app.adjustMeters(-50);
  assert.equal(app.draft.distance, 100.1);
  app.setDistance(25);
  app.adjustMeters(-50);
  assert.equal(app.draft.distance, 1);
  app.setDistance(9995);
  app.adjustMeters(50);
  assert.equal(app.draft.distance, 10000);
});

test('short repeats show the goal, intermediate 100 m passes and the last partial stretch', () => {
  const app = openTraining();
  app.setDistance(200);
  app.editTarget('seconds', '40');
  app.finishTarget();
  assert.equal(app.shortRun.value, true);
  assert.equal(app.paceValue.value, '3:20');
  assert.deepEqual(app.splits.value.map(s => [s.at, s.elapsed]), [[100, 20], [200, 40]]);
  app.setDistance(150);
  assert.deepEqual(app.splits.value.map(s => s.meters), [100, 50]);
  app.setDistance(60);
  assert.deepEqual(app.splits.value.map(s => s.at), [60]);
  app.setDistance(350);
  assert.equal(app.shortRun.value, false);
  assert.deepEqual(app.splits.value.map(s => s.at), [350]);
  app.chooseLane(1);
  assert.equal(app.shortRun.value, true);
  assert.deepEqual(app.splits.value.map(s => s.at), [100, 200, 300, 350]);
});

test('the map opens on the first actual walk and explains an unchanged route', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  assert.equal(app.defaultRun.value, 1);
  app.toggleOptimization();
  assert.equal(app.defaultRun.value, 2);
  assert.equal(app.firstWalk.value.walkDistance, 50);
  assert.equal(app.noWalkReason.value, '');
  assert.equal(usePlanner(runtime, assert.fail).defaultRun.value, 2);
  app.chooseLane(1);
  app.setDistance(600);
  app.setCount(6);
  assert.equal(app.defaultRun.value, 4);
  assert.equal(app.firstWalk.value.walkDirection, -1);
  app.prefs.value.walkLimit = 0;
  assert.equal(app.defaultRun.value, 1);
  assert.match(app.noWalkReason.value, /límite de 0 m/);
  app.setDistance(357);
  assert.match(app.noWalkReason.value, /termina en la salida/);
  app.setCount(1);
  assert.equal(app.defaultRun.value, 0);
  app.toggleOptimization();
  assert.equal(app.noWalkReason.value, '');
});

test('automatic walks and the optional cap survive favorites, recents, reload and sharing', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.chooseLane(1);
  app.setCount(6);
  app.setDistance(600, 'preset');
  app.prefs.value.optimize = true;
  app.save();
  assert.equal(app.walkMode.value, 'auto');
  assert.equal(app.walkLimit.value, null);
  assert.equal(app.session.value.walk.distance, 15);
  app.toggleFavorite();
  app.limitWalk(true);
  assert.equal(app.walkLimit.value, 15);
  app.prefs.value.walkLimit = 5;
  app.save();
  assert.equal(app.session.value.walk.distance, 25);
  assert.equal(app.blockedWalk.value, undefined);
  const shared = usePlanner(browser(null, '#' + app.shareParams()), () => {});
  assert.equal(shared.walkMode.value, 'auto');
  assert.equal(shared.walkLimit.value, 5);
  assert.equal(shared.session.value.walk.distance, 25);
  shared.prefs.value.walkLimit = 0;
  assert.equal(shared.session.value.walk, null);
  shared.limitWalk(false);
  assert.equal(shared.session.value.walk.distance, 15);
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.walkLimit.value, 5);
  assert.match(copy.favorites.value[0].details, /Automática$/);
  copy.recall(copy.favorites.value[0].entry);
  assert.equal(copy.walkLimit.value, null);
  assert.equal(copy.session.value.walk.distance, 15);
  assert.match(copy.recent.value[0].details, /Automática · hasta 5 m/);
  copy.recall(copy.recent.value[0].entry);
  assert.equal(copy.session.value.walk.distance, 25);
});

test('the manual default does not impose a limit on automatic routes', () => {
  const app = openTraining();
  app.prefs.value.optimize = true;
  app.setWalkMode('nearest');
  assert.equal(app.walkLimit.value, 65);
  app.setWalkMode('auto');
  assert.equal(app.walkLimit.value, null);
  app.prefs.value.walkLimit = 0;
  app.setWalkMode('forward');
  assert.equal(app.walkLimit.value, 0);
  app.setWalkMode('auto');
  assert.equal(app.walkLimit.value, 0);
});

test('the walking prompt offers the smallest whole-meter cap and saves the strategy', () => {
  const app = openTraining();
  app.setDistance(400);
  app.chooseLane(1);
  app.setWalkMode('forward');
  assert.equal(app.blockedWalk.value, undefined);
  app.prefs.value.optimize = true;
  assert.equal(app.blockedWalk.value.index, 1);
  assert.equal(app.requiredLimit.value, 136);
  assert.equal(app.session.value.walk, null);
  app.allowWalk();
  assert.equal(app.blockedWalk.value, undefined);
  assert.equal(app.session.value.walk.distance, 135.5);
  const shared = usePlanner(browser(null, '#' + app.shareParams()), () => {});
  assert.equal(shared.walkMode.value, 'forward');
  assert.equal(shared.walkLimit.value, 136);
  assert.equal(shared.session.value.rows[1].walkDirection, 1);
  shared.setWalkMode('nearest');
  assert.equal(shared.walkLimit.value, 90);
  assert.equal(shared.session.value.rows[1].walkDirection, -1);
  shared.prefs.value.optimize = false;
  assert.equal(shared.session.value.walk, null);
});

test('table links share only the 10K reference and preserve the recipient’s workout', () => {
  const app = usePlanner(browser(), assert.fail);
  const before = app.session.value;
  app.changeView('paces');
  assert.equal(String(app.shareParams()), 'ritmos=52-53');
  assert.equal(app.table.value.intervals.length, 10);
  assert.deepEqual(app.table.value.zones.map(z => z.fc), [4, 3, 2]);
  assert.deepEqual(app.table.value.intervals[1], { distance: 300, seconds: 74, pace: '4:06' });
  app.selectTable(1);
  assert.equal(String(app.shareParams()), 'ritmos=40');
  assert.deepEqual(app.table.value.intervals[7], { distance: 1200, seconds: 263, pace: '3:39–3:44' });
  assert.deepEqual(app.table.value.zones.map(z => z.fc), [4, 3, 3]);
  const recipient = browser(JSON.stringify({ version: 1, plan: DEFAULT_PLAN, preferences: { distance: 825, distanceCount: 7 } }), '#' + app.shareParams());
  const copy = usePlanner(recipient, assert.fail);
  assert.equal(copy.paces.value, true);
  assert.equal(copy.table.value.time, '40 min');
  copy.changeView('all');
  assert.equal(copy.draft.distance, 825);
  assert.equal(copy.draft.count, 7);
  app.changeView('all');
  assert.deepEqual(app.session.value, before);
});

test('a coach can alternate two runners, reload, and recover the original target and map settings', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  assert.equal(app.recent.value.length, 0);
  app.setCount(8);
  app.setDistance(400, 'preset');
  app.chooseLane(1);
  app.setStart(37.5);
  app.prefs.value.optimize = true;
  app.prefs.value.walkLimit = 45;
  app.setWalkMode('origin');
  app.editTarget('seconds', '90');
  app.finishTarget();
  app.chooseLane(2);
  app.setStart(25);
  app.setDistance(800, 'preset');
  app.prefs.value.optimize = false;
  app.editTarget('pace', '425');
  app.finishTarget();
  assert.deepEqual(app.recent.value.map(item => item.title), ['8 × 400 m']);
  const restored = usePlanner(runtime, assert.fail);
  const calibration = restored.state.calibration;
  restored.recall(restored.recent.value[0].entry);
  assert.equal(restored.length.value, 357);
  assert.equal(restored.state.plan.start, 37.5);
  assert.equal(restored.state.calibration, calibration);
  assert.equal(restored.walkMode.value, 'origin');
  assert.equal(restored.walkLimit.value, 45);
  assert.equal(restored.prefs.value.optimize, true);
  assert.equal(restored.session.value.plan.target.mode, 'seconds');
  assert.equal(restored.secondsValue.value, 90);
  assert.equal(restored.totalSeconds.value, 720);
  restored.recall(restored.recent.value[0].entry);
  assert.equal(restored.state.plan.start, 25);
  assert.equal(restored.length.value, 364);
  assert.equal(restored.session.value.plan.target.mode, 'pace');
  assert.equal(restored.paceValue.value, '4:25');
  assert.equal(restored.prefs.value.optimize, false);
  assert.equal(restored.recent.value.length, 1);
});

test('typing and incomplete values do not create intermediate workouts', () => {
  const app = openTraining();
  app.setDistance(400, 'preset');
  app.editTarget('seconds', '88');
  app.finishTarget();
  for (const value of ['', '1', '10', '100', '1000']) app.setDistance(value, 'draft');
  app.save('preset');
  for (const value of ['5', '5:', '5:2', '5:20']) app.editTarget('pace', value);
  app.finishTarget();
  assert.deepEqual(app.recent.value.map(item => item.title), ['2 × 400 m']);
  app.changeView('paces');
  app.selectTable(1);
  app.changeView('all');
  assert.equal(app.recent.value.length, 1);
  app.editTarget('pace', '4:78');
  app.recall(app.recent.value[0].entry);
  assert.equal(app.validTime.value, true);
  assert.equal(app.secondsValue.value, 88);
  assert.equal(app.recent.value[0].target, '5:20/km');
});

test('a continuous run can be recalled after a reload with pace derived from seconds', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setDistance(400, 'preset');
  app.editTarget('seconds', '90');
  app.finishTarget();
  app.changeView('km');
  app.prefs.value.kilometers = 3000;
  app.save('preset');
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.km.value, true);
  assert.equal(restored.totalSeconds.value, 675);
  restored.changeView('all');
  restored.setDistance(600, 'preset');
  const kmEntry = restored.recent.value.find(item => item.entry.view === 'km');
  assert.equal(kmEntry.equivalent, '11:15 en total');
  restored.recall(kmEntry.entry);
  assert.equal(restored.km.value, true);
  assert.equal(restored.paceValue.value, '3:45');
  assert.equal(restored.totalMeters.value, 3000);
  assert.equal(restored.totalSeconds.value, 675);
});

test('history is local, shared links cannot inject it and clearing keeps the active calculation', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setDistance(627, 'preset');
  app.setDistance(400, 'preset');
  const params = app.shareParams();
  const data = JSON.parse(params.get('session'));
  assert.equal(data.recents, undefined);
  assert.equal(data.preferences.customDistances, undefined);
  data.recents = app.recent.value.map(item => item.entry);
  const shared = usePlanner(browser(null, '#session=' + encodeURIComponent(JSON.stringify(data))), () => {});
  assert.equal(shared.recent.value.length, 0);
  assert.equal(app.recent.value.length, 1);
  app.clearRecents();
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.recent.value.length, 0);
  assert.equal(restored.custom.value.length, 0);
  assert.equal(restored.draft.distance, 400);
});

test('a reload before blur preserves the previous calculation without adding digits to the list', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setDistance(400, 'preset');
  app.editTarget('seconds', '88');
  app.finishTarget();
  for (const value of ['1', '10', '103']) app.editTarget('seconds', value);
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.secondsValue.value, 103);
  assert.deepEqual(restored.recent.value.map(item => item.target), ['1:28']);
});

test('quick pace uses one repetition and adjustments leave the workout unchanged', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.chooseLane(2);
  app.setDistance(400);
  app.setCount(8);
  app.setStart(25);
  app.editTarget('seconds', '1:30');
  app.finishTarget();
  assert.equal(app.repetitionTime.value, '1:30');
  app.changeView('pace', true);
  assert.equal(app.paceForm.value.distance, '0.4');
  assert.equal(app.calculation.value.entry.pace, '3:45');
  app.adjustCalculation('distance', 0.1);
  app.adjustCalculation('time', 60);
  assert.equal(app.calculation.value.entry.pace, '5:00');
  app.adjustCalculation('pace', 1);
  assert.equal(app.calculation.value.entry.pace, '5:00');
  assert.equal(app.calculation.value.entry.time, '2:30');
  assert.equal(app.calculation.value.entry.mode, 'pace');
  assert.equal(app.secondsValue.value, 90);
  app.changeView('all');
  assert.equal(app.onTrack.value, true);
  assert.equal(app.paceValue.value, '3:45');
  assert.equal(app.repetitionTime.value, '1:30');
  assert.equal(app.prefs.value.distanceCount, 8);
  assert.equal(app.prefs.value.distance, 400);
  assert.equal(app.state.plan.lane, 2);
  assert.equal(app.state.plan.start, 25);
  app.changeView('pace');
  assert.equal(app.paceForm.value.distance, '0.5');
  app.changeView('all');
  assert.equal(JSON.parse(app.shareParams().get('session')).preferences.calculation, undefined);
});

test('pace calculator supports private favorites, history, reload and standalone links', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setDistance(425.1);
  app.changeView('pace', true);
  assert.equal(app.paceForm.value.distance, '0.4251');
  app.setCalculationField('mode', 'time');
  app.setCalculationField('distance', '5');
  app.setCalculationField('pace', '500');
  assert.equal(app.calculation.value.entry.time, '25:00');
  app.toggleFavorite();
  app.setCalculationField('mode', 'pace');
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  assert.equal(app.recent.value.some(item => item.entry.distance === '5'), false);
  app.setCalculationField('mode', 'time');
  assert.equal(app.isFavorite(app.currentFavorite.value), true);
  const link = app.shareParams();
  assert.equal(link.has('session'), false);
  assert.equal(link.has('recents'), false);
  const copy = usePlanner(browser(null, '#' + link), assert.fail);
  assert.equal(copy.calculator.value, true);
  assert.equal(copy.calculation.value.entry.time, '25:00');
  assert.equal(copy.favorites.value.length, 0);
  assert.equal(copy.prefs.value.distance, 1000);
  const again = usePlanner(runtime, assert.fail);
  assert.equal(again.calculator.value, true);
  again.changeView('all');
  assert.equal(again.recent.value[0].entry.view, 'pace');
  again.recall(again.favorites.value[0].entry);
  assert.equal(again.calculation.value.entry.time, '25:00');
  again.editCalculation('pace', '0:00');
  assert.equal(again.currentFavorite.value, undefined);
  assert.equal(again.calculation.value, null);
});

test('pace adjustments update editable fields, respect drafts and persist the result', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.changeView('pace');
  app.setCalculationField('mode', 'distance');
  app.editCalculation('time', '0:');
  app.adjustCalculation('pace', 10);
  assert.equal(app.paceForm.value.time, '0:');
  assert.equal(app.paceForm.value.pace, '3:40');
  assert.equal(app.calculation.value, null);
  app.setCalculationField('time', '11:00');
  assert.equal(app.calculation.value.entry.distance, '3');
  app.setCalculationField('mode', 'time');
  app.adjustCalculation('pace', -10);
  app.adjustCalculation('distance', -1);
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.calculation.value.entry.time, '7:00');
  assert.deepEqual(restored.calculatorFields.value.map(field => field.adjustments.length), [4, 4, 0]);
  restored.adjustCalculation('time', 60);
  assert.equal(restored.calculation.value.entry.pace, '3:30');
});

test('continuous laps keep the corner and lap count across lanes, independent of series', () => {
  const app = openTraining();
  app.setCount(6);
  app.setDistance(600);
  app.toggleOptimization();
  app.setStart(app.corners.value[3]);
  app.setLapMode(true);
  app.setLaps(5);
  for (const [lane, meters] of [1750, 1785, 1820].entries()) {
    app.chooseLane(lane);
    assert.equal(app.totalMeters.value, meters);
    assert.equal(app.session.value.rows.length, 1);
    assert.equal(app.session.value.walk, null);
    assert.equal(app.row.value.start, app.corners.value[3]);
    assert.ok(Math.abs(app.row.value.finish - app.row.value.start) < 1e-8);
    assert.equal(app.splits.value.length, 5);
    assert.equal(app.splits.value.at(-1).at, meters);
    assert.equal(app.totalSeconds.value, meters * 210 / 1000);
    assert.equal(app.planFinish.value, 'Terminas donde sales.');
    assert.equal(app.targetFields.value[1].label, 'Tiempo total');
  }
  app.setLapMode(false);
  assert.equal(app.prefs.value.optimize, true);
  assert.equal(app.totalMeters.value, 3600);
  assert.equal(app.session.value.rows.length, 6);
  app.setLapMode(true);
  assert.equal(app.prefs.value.laps, 5);
});

test('lap plans survive a reload, favorites and links with a single continuous distance', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.chooseLane(1);
  app.setLapMode(true);
  app.setLaps(5);
  app.setStart(45.5);
  assert.equal(app.planDistance.value, '5 vueltas completas · 1,785 m');
  assert.equal(app.repetitionTime.value, '6:14.9');
  app.toggleFavorite();
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.totalMeters.value, 1785);
  assert.equal(copy.state.plan.start, 45.5);
  const link = app.shareParams();
  const { preferences } = JSON.parse(link.get('session'));
  assert.equal(preferences.distanceCount, 1);
  assert.equal(preferences.distance, 1785);
  const shared = usePlanner(browser(null, '#' + link), () => {});
  assert.equal(shared.byLaps.value, true);
  assert.equal(shared.state.plan.start, 45.5);
  shared.chooseLane(2);
  assert.equal(shared.totalMeters.value, 1820);
  copy.resetPlan();
  assert.equal(copy.byLaps.value, false);
  assert.equal(copy.favorites.value[0].title, '5 vueltas · 1,785 m');
  copy.recall(copy.favorites.value[0].entry);
  assert.equal(copy.byLaps.value, true);
  assert.equal(copy.totalMeters.value, 1785);
  assert.equal(copy.state.plan.start, 45.5);
  copy.recall(copy.recent.value.find(item => !item.entry.laps).entry);
  assert.equal(copy.byLaps.value, false);
  assert.equal(copy.totalMeters.value, 2000);
});

test('continuous laps ignore invalid hidden drafts and respect the distance limit', () => {
  const app = openTraining();
  app.setDistance('');
  app.setCount('');
  app.setLapMode(true);
  assert.equal(app.validTime.value, true);
  app.chooseLane(2);
  app.setLaps(app.maxLaps);
  for (const bad of [0, -1, 1.5, '4', NaN, app.maxLaps + 1]) app.setLaps(bad);
  assert.equal(app.totalMeters.value, 9828);
  app.setLapMode(false);
  assert.equal(app.validRoute.value, false);
});

test('custom kilometers preserve a partial finish, history, favorites and links', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.changeView('km');
  app.setKilometers('21,0975', 'draft');
  assert.equal(app.totalMeters.value, 21097.5);
  app.finishKilometers();
  assert.equal(app.kmField.value.value, '21.0975');
  assert.equal(app.splits.value.at(-1).at, 21097.5);
  assert.equal(app.totalSeconds.value, 21097.5 * 210 / 1000);
  app.toggleFavorite();
  const shared = usePlanner(browser(null, '#' + app.shareParams()), () => {});
  assert.equal(shared.totalMeters.value, 21097.5);
  app.setKilometers(5);
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.recent.value[0].entry.kilometers, 21097.5);
  copy.recall(copy.favorites.value[0].entry);
  assert.equal(copy.totalMeters.value, 21097.5);
  copy.changeView('pace', true);
  assert.equal(copy.paceForm.value.distance, '21.0975');
});

test('kilometer summary follows the selected lane and includes the exact total', () => {
  const app = openTraining();
  app.changeView('km');
  app.setKilometers('6.069');
  app.chooseLane(1);
  assert.deepEqual(app.kmLapSummary.value, { laps: 17, extra: 0, total: '6,069 m', lane: 'Medio' });
  app.chooseLane(0);
  assert.deepEqual(app.kmLapSummary.value, { laps: 17, extra: 119, total: '6,069 m', lane: 'Interior' });
  app.setKilometers('0.35');
  assert.equal(app.kmLapSummary.value.laps, 1);
  app.setKilometers('0.2');
  assert.equal(app.kmLapSummary.value.laps, 0);
  assert.equal(app.kmLapSummary.value.extra, 200);
  app.setKilometers('21.0975');
  assert.equal(app.kmLapSummary.value.extra, 97.5);
  assert.equal(app.kmLapSummary.value.total, '21,097.5 m');
  app.setKilometers('', 'draft');
  assert.equal(app.kmLapSummary.value, null);
});

test('kilometer edits validate drafts and adjust by 100 m or 1 km without rounding', () => {
  const app = openTraining();
  app.changeView('km');
  app.setKilometers('3.4567');
  app.adjustKilometers('distance', 0.1);
  app.adjustKilometers('distance', 1);
  assert.equal(app.totalMeters.value, 4556.7);
  for (const value of ['', '0', '0.0001', '100.1', '-3', '3.12345', 'foo']) {
    app.setKilometers(value, 'draft');
    assert.equal(app.validTime.value, false);
    assert.equal(app.totalMeters.value, 4556.7);
    assert.equal(app.currentFavorite.value, null);
  }
  app.setKilometers(100);
  assert.equal(app.validTime.value, true);
  assert.ok(app.kmField.value.adjustments.slice(2).every(step => step.disabled));
  app.setKilometers('0.4');
  assert.equal(app.totalMeters.value, 400);
  assert.equal(app.splits.value.at(-1).at, 400);
});

test('series preview locates the first finish and shows laps per repetition', () => {
  const app = openTraining();
  assert.equal(app.planDistance.value, '2 vueltas + 300 m por repetición');
  assert.equal(app.planFinish.value, 'Primera meta en la curva superior · lado izquierdo.');
  app.setStart(app.corners.value[3]);
  assert.equal(app.planFinish.value, 'Primera meta en la curva inferior · lado derecho.');
  app.setDistance(350);
  assert.equal(app.planFinish.value, 'Terminas donde sales.');
});

test('a dragged start stays on the same part of the bend when switching lanes', () => {
  const app = openTraining();
  app.setLapMode(true);
  app.setLaps(5);
  app.setStart(320);
  const zone = () => describeTrackPoint(app.state.plan.lane, app.state.plan.start, app.length.value, app.anchors.value);
  const point = zone();
  app.chooseLane(2);
  assert.equal(zone(), point);
  assert.ok(Math.abs(app.state.plan.start - 332.4) < 0.2);
  assert.equal(app.totalMeters.value, 1820);
  app.chooseLane(0);
  assert.ok(Math.abs(app.state.plan.start - 320) < 0.2);
});

test('a dragged start uses the new lane calibration without changing any reference', () => {
  const app = openTraining();
  const anchors = app.state.calibration[2];
  anchors[0].fraction = (anchors[0].fraction + 0.5) % 1;
  anchors[0].measured = true;
  const saved = JSON.stringify(app.state.calibration);
  app.setStart(25);
  app.chooseLane(2);
  assert.equal(app.state.plan.start, 207);
  assert.equal(JSON.stringify(app.state.calibration), saved);
});

test('each pace tab uses the latest inputs and result from the other tabs', () => {
  const app = usePlanner(browser(), assert.fail);
  app.changeView('pace');
  const checkTab = (mode, distance, pace, time) => {
    app.setCalculationField('mode', mode);
    const fields = app.calculatorFields.value;
    assert.deepEqual(fields.filter(field => field.result).map(field => field.id), [mode]);
    assert.deepEqual(Object.fromEntries(fields.map(field => [field.id, field.value])), { distance, pace, time });
  };
  app.setCalculationField('mode', 'time');
  app.setCalculationField('distance', 5);
  app.editCalculation('pace', '500');
  checkTab('distance', '5', '5:00', '25:00');
  app.editCalculation('time', '3000');
  checkTab('pace', '6', '5:00', '30:00');
  app.setCalculationField('distance', 10);
  checkTab('time', '10', '3:00', '30:00');
  app.adjustCalculation('pace', 10);
  checkTab('distance', '10', '3:10', '31:40');
});

test('switching tabs keeps fractional results stable through favorites, reload and links', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.changeView('pace');
  app.setCalculationField('mode', 'distance');
  app.setCalculationField('time', '25:00');
  app.setCalculationField('pace', '4:39');
  app.toggleFavorite();
  const original = app.calculation.value.entry;
  assert.equal(original.distance, '5.3763');
  for (const mode of ['time', 'pace', 'distance', 'pace']) {
    app.setCalculationField('mode', mode);
    assert.equal(app.isFavorite(app.currentFavorite.value), mode === 'distance');
    assert.equal(app.calculation.value.distance, 1500 / 279);
    assert.equal(app.calculation.value.entry.pace, '4:39');
    assert.equal(app.calculation.value.entry.time, '25:00');
  }
  const shared = usePlanner(browser(null, '#' + app.shareParams()), assert.fail);
  for (const copy of [usePlanner(runtime, assert.fail), shared]) {
    assert.equal(copy.paceForm.value.mode, 'pace');
    copy.setCalculationField('mode', 'distance');
    assert.deepEqual(copy.calculation.value.entry, original);
  }
});

test('switching tabs with an incomplete input clears the stale result and allows recovery', () => {
  const app = usePlanner(browser(), assert.fail);
  app.changeView('pace');
  app.setCalculationField('distance', 5);
  app.editCalculation('time', '');
  app.setCalculationField('mode', 'time');
  assert.equal(app.calculation.value, null);
  assert.equal(app.calculationSummary.value, '');
  assert.equal(app.paceForm.value.pace, '');
  assert.equal(app.paceForm.value.distance, '5');
  app.setCalculationField('pace', '530');
  assert.equal(app.calculation.value.entry.time, '27:30');
});

test('the kilometer mode can switch directly to laps or series without losing either plan', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.setCount(6);
  app.setDistance(400);
  app.setLapMode(true);
  app.setLaps(5);
  app.changeView('km');
  app.setKilometers('7.5');
  const restored = usePlanner(runtime, assert.fail);
  assert.equal(restored.km.value, true);
  assert.equal(restored.totalMeters.value, 7500);
  restored.setLapMode(true);
  assert.equal(restored.km.value, false);
  assert.equal(restored.prefs.value.laps, 5);
  assert.equal(restored.totalMeters.value, 1750);
  restored.changeView('km');
  restored.setLapMode(false);
  assert.equal(restored.km.value, false);
  assert.equal(restored.byLaps.value, false);
  assert.equal(restored.totalMeters.value, 2400);
  assert.equal(restored.recent.value[0].entry.view, 'km');
  restored.changeView('km');
  assert.equal(restored.totalMeters.value, 7500);
  restored.setLapMode(true);
  assert.equal(restored.prefs.value.laps, 5);
});

test('saving a different Pace tab adds a snapshot and removing one leaves the other intact', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.toggleFavorite();
  app.setCalculationField('mode', 'time');
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  app.toggleFavorite();
  const copy = usePlanner(runtime, assert.fail);
  assert.deepEqual(copy.favorites.value.map(item => item.entry.mode), ['time', 'pace']);
  assert.notEqual(copy.favorites.value[0].details, copy.favorites.value[1].details);
  copy.recall(copy.favorites.value[1].entry);
  assert.equal(copy.paceForm.value.mode, 'pace');
  assert.equal(copy.isFavorite(copy.currentFavorite.value), true);
  copy.setCalculationField('distance', '1.5');
  assert.equal(copy.isFavorite(copy.currentFavorite.value), false);
  copy.setCalculationField('distance', '1,0');
  assert.equal(copy.isFavorite(copy.currentFavorite.value), true);
  copy.toggleFavorite();
  assert.deepEqual(usePlanner(runtime, assert.fail).favorites.value.map(item => item.entry.mode), ['time']);
});

test('training snapshots ignore obsolete filters and restore format and marks independently', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.toggleFavorite();
  app.setTimeFormat('seconds');
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  app.prefs.value.showTicks = false;
  app.prefs.value.shortcuts = '21K';
  app.toggleFavorite();
  const copy = usePlanner(runtime, assert.fail);
  const [changed, original] = copy.favorites.value;
  copy.recall(original.entry);
  assert.equal(copy.timeFormat.value, 'clock');
  assert.equal(copy.presets.value.length, 16);
  assert.equal(copy.prefs.value.showTicks, true);
  copy.recall(changed.entry);
  assert.equal(copy.timeFormat.value, 'seconds');
  assert.equal(copy.presets.value.length, 16);
  assert.equal(changed.entry.shortcuts, undefined);
  assert.equal(copy.prefs.value.showTicks, false);
  assert.equal(copy.isFavorite(copy.currentFavorite.value), true);
  copy.prefs.value.lookup.pace = '4:15';
  assert.equal(copy.isFavorite(copy.currentFavorite.value), false);
  assert.equal(changed.entry.lookup.pace, '3:30');
  assert.equal(usePlanner(runtime, assert.fail).timeFormat.value, 'seconds');
});

test('a saved lap count never replaces the session behind Series', () => {
  const app = openTraining();
  app.setLapMode(true);
  app.setLaps(17);
  app.toggleFavorite();
  app.setLapMode(false);
  app.setCount(8);
  app.setDistance(400);
  app.toggleOptimization();
  app.recall(app.favorites.value[0].entry);
  assert.equal(app.prefs.value.laps, 17);
  assert.equal(app.isFavorite(app.currentFavorite.value), true);
  app.setLapMode(false);
  assert.equal(app.totalMeters.value, 3200);
  assert.equal(app.prefs.value.optimize, true);
});

test('custom kilometer favorites use the current draft, not a preset or a previous valid value', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.changeView('km');
  app.setKilometers('5');
  app.toggleFavorite();
  app.setKilometers('7,50', 'draft');
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  app.toggleFavorite();
  app.setKilometers('', 'draft');
  assert.equal(app.toggleFavorite(), false);
  app.setKilometers('5.000');
  assert.equal(app.isFavorite(app.currentFavorite.value), true);
  const copy = usePlanner(runtime, assert.fail);
  assert.deepEqual(copy.favorites.value.map(item => item.entry.kilometers), [7500, 5000]);
  copy.recall(copy.favorites.value[0].entry);
  assert.equal(copy.kmField.value.value, '7.5');
  copy.chooseLane(1);
  assert.equal(copy.isFavorite(copy.currentFavorite.value), false);
  copy.chooseLane(0);
  assert.equal(copy.isFavorite(copy.currentFavorite.value), true);
});

test('map summary follows the active run, selected lane and recalled configuration', () => {
  const app = openTraining();
  app.changeView('km');
  app.chooseLane(1);
  app.setKilometers('7');
  const saved = app.currentFavorite.value;
  const summary = () => app.routeSummary.value;
  assert.deepEqual(summary(), {
    lane: 'Medio', repeated: false, count: null, distance: '7', unit: 'km', laps: 19,
    remainder: '+ 217 m', breakdown: '19 vueltas + 217 m',
  });
  assert.equal(formatTime(app.lapSeconds.value), '1:15');
  assert.equal(formatTime(app.totalSeconds.value), '24:30');
  app.chooseLane(0);
  assert.equal(summary().breakdown, '20 vueltas completas');
  app.setKilometers('0.2');
  assert.equal(summary().breakdown, 'Menos de una vuelta');
  app.setKilometers('', 'draft');
  assert.equal(summary().distance, '—');
  assert.equal(summary().laps, '—');
  app.recall(saved);
  assert.equal(summary().breakdown, '19 vueltas + 217 m');
  app.setLapMode(true);
  app.setLaps(17);
  assert.equal(summary().distance, '6,069');
  assert.equal(summary().breakdown, '17 vueltas completas');
});

test('series summary distinguishes laps per repetition from total running distance', () => {
  const app = openTraining();
  app.setCount(6);
  app.setDistance(400);
  app.toggleOptimization();
  assert.equal(app.routeSummary.value.count, 6);
  assert.equal(app.routeSummary.value.distance, '400');
  assert.equal(app.routeSummary.value.breakdown, '1 vuelta + 50 m por rep.');
  assert.equal(app.totalMeters.value, 2400);
  app.setCount(1);
  assert.equal(app.routeSummary.value.breakdown, '1 vuelta + 50 m');
  app.setDistance('');
  assert.equal(app.routeSummary.value.distance, '—');
});

test('table favorites retain the exact query across changes, reload and sharing', () => {
  const runtime = browser();
  const app = openTraining(runtime);
  app.chooseLane(2);
  app.changeView('tables');
  assert.equal(app.prefs.value.reference.lane, 2);
  const before = app.recent.value;
  const entry = { view: 'tables', kind: 'series', lane: 1, step: 5, start: 500, at: 277 };
  app.changeReference(entry);
  assert.equal(app.toggleFavorite(), true);
  app.changeReference({ ...entry, at: 278 });
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  assert.deepEqual(app.recent.value, before);
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.inTables.value, true);
  assert.equal(copy.currentFavorite.value.at, 278);
  copy.recall(copy.favorites.value[0].entry);
  assert.deepEqual(copy.currentFavorite.value, entry);
  const shared = usePlanner(browser(null, '#' + copy.shareParams()), assert.fail);
  assert.deepEqual(shared.currentFavorite.value, entry);
  assert.equal(shared.favorites.value.length, 0);
  const warnings = [];
  const invalid = usePlanner(browser(null, '#tables=%7B'), warning => warnings.push(warning));
  assert.equal(invalid.inTables.value, false);
  assert.equal(warnings.length, 1);
});

test('applying a cell preserves the selected lane, exact time and independent series settings', () => {
  const app = openTraining();
  app.setDistance(400);
  app.setCount(6);
  function apply(kind, at, input, options = {}) {
    app.changeView('tables');
    app.changeReference({ kind, ...options });
    app.applyReference(input, at);
    assert.equal(app.state.plan.lane, input.lane);
    assert.equal(app.prefs.value.reference.at, at);
    assert.equal(app.prefs.value.reference.lane, input.lane);
  }
  apply('laps', 17, { lane: 1, laps: 17 });
  assert.equal(app.runMeters.value, 6069);
  assert.equal(app.byLaps.value, true);
  apply('laps', 28, { lane: 1, laps: 28 });
  assert.equal(app.km.value, true);
  assert.equal(app.runMeters.value, 9996);
  apply('clock', 88, { lane: 0, meters: 5000, pace: 88000 / 350 });
  assert.ok(Math.abs(app.lapSeconds.value - 88) < 1e-8);
  apply('goal', 3901, { lane: 1, meters: 10000, pace: 3901 / 10 }, { goal: 10 });
  assert.ok(Math.abs(app.totalSeconds.value - 3901) < 1e-8);
  apply('series', 277, { lane: 2, distance: 800, pace: 277 }, { start: 500 });
  assert.equal(app.byLaps.value, false);
  assert.equal(app.session.value.rows.length, 6);
  assert.equal(app.row.value.distance, 800);
  assert.equal(app.row.value.pace, 277);
});
