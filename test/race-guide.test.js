import test from 'node:test';
import assert from 'node:assert/strict';
import { clockInWords, guideTopics, markerTerms, pulseFormulas, pulsePercentages, searchGuide, trainingTerms, trainingUses } from '../race-guide.js';
import { heartRate, predict } from '../vendor/running-formulas/index.js';

test('help reads the times shown in the tables including hours and tenths', () => {
  assert.equal(clockInWords('2:17.7'), '2 minutos, 17 segundos y 7 décimas');
  assert.equal(clockInWords('0:30'), '30 segundos');
  assert.equal(clockInWords('1:00:01'), '1 hora y 1 segundo');
  assert.equal(clockInWords('6:00'), '6 minutos');
  assert.equal(clockInWords('—'), '—');
});

test('the guide finds practical questions and terms without special keyboard characters', () => {
  for (const [query, expected] of [['primera vez', 'start'], ['voy muy rápido', 'pace'], ['caminadora', 'units'], ['4 x 400', 'intervals'], ['VO2', 'markers'],
    ['frecuencia cardiaca', 'heart'], ['ritmo reloj', 'pace'], ['VDOT', 'daniels'], ['rodaje suave', 'training']]) {
    assert.ok(searchGuide(query).some(([key]) => key === expected), query);
  }
  assert.deepEqual(searchGuide('zzzzzzz'), []);
  assert.equal(searchGuide('').length, Object.keys(guideTopics).length);
});

test('every topic and training term has practical guidance', () => {
  for (const topic of Object.values(guideTopics)) {
    assert.ok(topic.use && topic.entries.length);
    for (const [term, definition] of topic.entries) assert.ok(term && definition);
  }
  for (const key of [...Object.keys(trainingTerms), ...Object.keys(markerTerms)]) assert.ok(trainingUses[key], key);
  for (const key of Object.keys(predict('daniels', 5, 1500, 10).training)) assert.ok(trainingTerms[key], key);
});

test('the pulse guide covers every formula and uses the same percentages as the calculator', () => {
  const { estimates, zones } = heartRate(35, 100, 200);
  assert.deepEqual(Object.keys(estimates).sort(), Object.keys(pulseFormulas).sort());
  for (const [key, { max, reserve }] of Object.entries(zones)) {
    assert.ok(trainingTerms[key]);
    assert.deepEqual(pulsePercentages[key], [max.map(n => n / 2).join('–'), reserve.map(n => n - 100).join('–')]);
  }
  assert.deepEqual(heartRate(35, 60, 180).zones.recovery_jogs, { max: [108, 126], reserve: [126, 138] });
});
