import test from 'node:test';
import assert from 'node:assert/strict';
import { convert, danielsTraining, distances, heartRate, predict, vdot } from '../vendor/running-formulas/index.js';
import { exampleRace, presetMark, racePresets, racePace, raceTime, raceValues, readRace } from '../race-calculator.js';
import { usePlanner } from '../planner.js';

function browser(hash = '') {
  const records = new Map();
  const location = { hash, pathname: '/', search: '' };
  return {
    location,
    localStorage: {
      getItem: key => records.get(key) ?? null,
      setItem: (key, data) => records.set(key, data),
    },
    history: { replaceState() { location.hash = ''; } },
  };
}

test('McMillan uses the 38 metric equivalents and preserves the source performance', () => {
  const { races, goal, markers, training } = predict('mcmillan', 5, 1500, 10);
  assert.equal(races.length, 38);
  assert.equal(raceTime(goal.time), '51:55');
  assert.equal(racePace(goal.pace), '5:12');
  assert.equal(raceTime(races.find(r => r.distance === 42.195).time), '4:03:36');
  assert.equal(raceTime(races.find(r => r.distance === 21.0975).time), '1:55:45');
  assert.deepEqual(Object.values(markers).map(racePace), ['5:03', '5:15', '4:31']);
  assert.deepEqual(training['endurance/easy_runs/1000'].map(racePace), ['5:42', '6:18']);
  assert.equal(Object.keys(training).length, 34);
  for (const row of races.filter(row => row.distance >= 0.4)) {
    const reverse = predict('mcmillan', row.distance, row.time, 5);
    assert.ok(Math.abs(reverse.goal.time - 1500) < 1e-8);
  }
});

test('event-specific polynomial results and both interval profiles use the input event', () => {
  const { goal, markers, training } = predict('mcmillan', 10, 2400, 5, true);
  assert.equal(goal.time.toFixed(3), '1155.717');
  assert.equal(markers.CV.toFixed(3), '236.390');
  assert.equal(training['speed/endurance_monster/400'][0].toFixed(3), '207.716');
  assert.equal(training['sprint/speedster/100'][1].toFixed(3), '187.089');
  assert.notDeepEqual(training['speed/speedster/400'], training['speed/endurance_monster/400']);
  assert.equal(predict('mcmillan', 6.75, 1900, 6.75, true).goal.time, 1900);
});

test('training ranges stay ordered when a polynomial leaves its useful interval', () => {
  for (const km of distances.filter(d => d >= 0.4)) {
    for (const pace of [60, 150, 300, 720, 1200]) {
      for (const detailed of [false, true]) {
        const result = predict('mcmillan', km, km * pace, 10, detailed);
        for (const [fast, slow] of Object.values(result.training)) assert.ok(fast > 0 && fast <= slow);
        for (const row of result.races) assert.ok(row.time === null || row.time > 0);
      }
    }
  }
});

test('Daniels estimates equal VDOT and exposes the source constant-velocity projection separately', () => {
  const result = predict('daniels', 5, 1500, 10);
  assert.equal(result.score.toFixed(1), '38.3');
  assert.equal(raceTime(result.goal.time), '51:53');
  assert.equal(raceTime(result.constantTime), '47:37');
  for (const race of result.races) assert.ok(Math.abs(vdot(race.distance, race.time) - result.score) < 0.0001);
  const training = danielsTraining(45);
  assert.equal(training.interval[0] - training.repetition[0], 15);
  assert.equal(result.training.marathon[0].toFixed(3), '338.362');
});

test('Riegel applies its exponent to arbitrary kilometer distances', () => {
  const result = predict('riegel', 5.3, 1363, 13.25);
  assert.equal(result.goal.time, 1363 * 2.5 ** 1.06);
  assert.deepEqual(result.training, {});
});

test('all speed and pace conversions round trip without rounding intermediate values', () => {
  const values = convert('kmh', 12);
  assert.equal(values.pace, 300);
  assert.equal(values.mile, 300 * 1.609344);
  for (const [unit, amount] of Object.entries(values)) {
    assert.ok(Math.abs(convert(unit, amount).kmh - 12) < 1e-10);
  }
  assert.equal(convert('mph', 0), null);
  assert.equal(convert('wrong', 2), null);
});

test('heart rate zones use eight estimates, manual maximum and both zone definitions', () => {
  const estimate = heartRate(35, 56);
  assert.equal(Object.keys(estimate.estimates).length, 8);
  assert.equal(estimate.estimated, 184);
  assert.deepEqual(estimate.zones.recovery_jogs, { max: [110, 129], reserve: [126, 139] });
  const manual = heartRate(35, 56, 190);
  assert.equal(manual.max, 190);
  assert.equal(manual.estimated, 184);
  assert.deepEqual(manual.zones.sprint, { max: [171, 190], reserve: [177, 190] });
  assert.equal(heartRate(0, 56), null);
  assert.equal(heartRate(35, 56, 56), null);
});

test('race input keeps exact values and rejects invalid methods, times and distances', () => {
  const race = readRace({ ...exampleRace, distance: '21,0975', input: 'pace', value: '530' });
  assert.equal(race.distance, '21.0975');
  assert.equal(race.value, '5:30');
  assert.equal(raceValues(race).time, 330 * 21.0975);
  for (const patch of [{ method: 'constructor' }, { value: '25:60' }, { value: '' }, { target: -1 },
    { distance: 0.1 }, { target: 'NaN' }, { input: 'distance' }, { value: '0:05' }]) {
    assert.equal(readRace({ ...exampleRace, ...patch }), null);
  }
});

test('all five shortcuts load the reference time, recompute pace and preserve the chosen method', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.changeView('times');
  assert.equal(app.raceForm.value.value, '33:28');
  app.editRace({ method: 'riegel', target: '15' }, 'switch');
  assert.deepEqual(racePresets.map(p => [p.km, p.time]), [
    [1, '5:39'], [5, '33:28'], [10, '1:06:26'], [21.0975, '2:13:52'], [42.195, '4:43:37'],
  ]);
  for (const preset of racePresets) {
    for (const input of ['time', 'pace']) {
      app.editRace({ input, value: '5:30' });
      app.editRace(presetMark(preset, app.raceForm.value), 'preset');
      const restored = usePlanner(runtime, assert.fail).raceForm.value;
      assert.equal(restored.method, 'riegel');
      assert.equal(restored.input, 'time');
      assert.equal(restored.value, preset.time);
      assert.equal(restored.target, '15');
      const values = raceValues(restored);
      assert.equal(values.distance, preset.km);
      assert.equal(values.pace, values.time / preset.km);
      assert.equal(values.error, '');
    }
  }
});

test('selecting the target as the source swaps distances and a new target leaves the mark alone', () => {
  const app = usePlanner(browser(), assert.fail);
  app.changeView('times');
  const ten = racePresets.find(item => item.km === 10);
  app.editRace(presetMark(ten, app.raceForm.value), 'preset');
  assert.equal(app.raceForm.value.target, '5');
  app.editRace({ target: '21.0975' }, 'preset');
  assert.equal(app.raceForm.value.distance, '10');
  assert.equal(app.raceForm.value.value, '1:06:26');
});

test('editing instantly saves a valid mark and the method, even before blur, while drafts stay isolated', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.changeView('all');
  const plan = app.currentFavorite.value;
  app.changeView('times');
  assert.equal(app.onTrack.value, false);
  assert.deepEqual(app.raceForm.value, exampleRace);
  app.editRace({ input: 'pace', value: '430' });
  assert.equal(usePlanner(runtime, assert.fail).raceForm.value.value, '4:30');
  app.editRace({ method: 'riegel' }, 'switch');
  app.editRace({ value: '' });
  assert.equal(app.currentFavorite.value, null);
  app.editRace({ method: 'daniels' }, 'switch');
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.raceForm.value.method, 'daniels');
  assert.equal(copy.raceForm.value.value, '4:30');
  copy.changeView('all');
  assert.deepEqual(copy.currentFavorite.value, plan);
  assert.equal(JSON.parse(copy.shareParams().get('session')).preferences.race, undefined);
});

test('favorites, history, direct links and reload restore the same race without private fields', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.changeView('times');
  app.editRace({ detailed: true, target: '21.0975', value: '2430' });
  app.finishRace();
  const race = app.currentFavorite.value;
  assert.equal(app.toggleFavorite(), true);
  const link = app.shareParams();
  assert.deepEqual([...link.keys()], ['times', 'method', 'distance', 'input', 'value', 'target', 'detailed']);
  app.changeView('pace');
  const again = usePlanner(runtime, assert.fail);
  assert.deepEqual(again.recent.value[0].entry, app.raceForm.value);
  assert.equal(again.recent.value[0].entry.options, undefined);
  again.recall(again.favorites.value[0].entry);
  assert.deepEqual(again.currentFavorite.value, race);
  const shared = browser('#' + link + '&age=35&rest=56');
  const recipient = usePlanner(shared, assert.fail);
  assert.deepEqual(recipient.currentFavorite.value, race);
  assert.equal(recipient.favorites.value.length, 0);
  recipient.editRace({ value: '23:40' });
  assert.equal(shared.location.hash, '');
  assert.equal(usePlanner(shared, assert.fail).raceForm.value.value, '23:40');
});

test('race favorites isolate projection settings, including nested pins, from the live form and links', () => {
  const runtime = browser();
  const app = usePlanner(runtime, assert.fail);
  app.changeView('times');
  Object.assign(app.raceOptions, { profile: 'speedster', imperial: true, step: 5, pins: [15, 7],
    age: '39', rest: '60', max: '182', amount: '7', unit: 'kmh' });
  app.toggleFavorite();
  const saved = app.favorites.value[0].entry;
  assert.deepEqual(saved.options, { profile: 'speedster', imperial: true, step: 5, pins: [7, 15] });
  app.raceOptions.pins.reverse();
  assert.equal(app.isFavorite(app.currentFavorite.value), true);
  app.raceOptions.pins.push(8);
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  assert.deepEqual(saved.options.pins, [7, 15]);
  app.toggleFavorite();
  const copy = usePlanner(runtime, assert.fail);
  assert.equal(copy.favorites.value.length, 2);
  Object.assign(copy.raceOptions, { age: '41', amount: '9' });
  copy.recall(copy.favorites.value[1].entry);
  assert.deepEqual(copy.currentFavorite.value, saved);
  assert.equal(copy.raceOptions.age, '41');
  assert.equal(copy.raceOptions.amount, '9');
  copy.raceOptions.pins.push(9);
  assert.deepEqual(copy.favorites.value[1].entry.options.pins, [7, 15]);
  assert.equal(copy.shareParams().has('options'), false);
  assert.equal(copy.snapshot().preferences.race.options, undefined);
});

test('Daniels stores only valid manual VDOT values and changing methods ignores inactive fields', () => {
  const app = usePlanner(browser(), assert.fail);
  app.changeView('times');
  app.editRace({ method: 'daniels' }, 'switch');
  app.raceOptions.score = '48,5';
  app.toggleFavorite();
  app.raceOptions.score = '48.50';
  assert.equal(app.isFavorite(app.currentFavorite.value), true);
  app.raceOptions.score = '49';
  assert.equal(app.isFavorite(app.currentFavorite.value), false);
  app.raceOptions.score = '101';
  assert.equal(app.toggleFavorite(), false);
  app.editRace({ method: 'riegel' }, 'switch');
  app.toggleFavorite();
  assert.equal(app.favorites.value[0].entry.options.score, undefined);
  app.recall(app.favorites.value[1].entry);
  assert.equal(app.raceOptions.score, '48.5');
  assert.equal(app.isFavorite(app.currentFavorite.value), true);
  assert.equal(app.shareParams().has('score'), false);
});
