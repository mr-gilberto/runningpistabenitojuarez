import { computed, reactive, ref, watch } from './vendor/vue.esm-browser.prod.js';
import { DEFAULT_PLAN, DEFAULT_WALK_LIMIT, LAP_LENGTHS, buildDistanceSession, formatMeters, formatSeconds, formatTime, formatTrackDistance, lapSplits, lookupTarget, mod, stepTarget } from './core.js';
import { adjacentStation, cornerStations, defaultCalibration, describeTrackPoint, mirroredStartOffset } from './map.js';
import { PACE_TABLES } from './pace-tables.js';
import { exampleRace, methods, readRace } from './race-calculator.js?v=km-table';
import { calculatePace, paceClock, paceFields, paceFieldError, paceResult, readField, stepPaceField } from './pace-calculator.js?v=pace-tabs';
import { seriesPresets } from './distance-groups.js';
import { readPreferences, MAX_LAPS, trainingInputs, validRunMeters } from './preferences.js?v=tables';
import { loadFavorites, loadRaceOptions, persistFavorites, persistRaceOptions, persistSession, readPackage, storageKey } from './persistence.js?v=tables';
import { describeWorkout, recentWorkouts, sameWorkout, workout } from './recent-workouts.js?v=tables';
import { describeFavorite, favoriteKey, readFavorite } from './favorites.js?v=tables';
import { readRaceOptions } from './race-options.js?v=favorites';
import { laneNames, readTable } from './track-tables.js';

const countSliderMax = 30;

function adjustments([small, large], canStep) {
  return [large, small, small, large].map((step, index) => {
    const change = index < 2 ? -step.amount : step.amount;
    return { change, label: step.label, disabled: !canStep(change) };
  });
}

function example() {
  return {
    plan: { ...DEFAULT_PLAN, lane: 0 },
    calibration: defaultCalibration(),
    preferences: readPreferences({ distance: 1000, distanceCount: 2, lookup: lookupTarget('pace', '3:30') }),
  };
}

export function usePlanner(browser, notify) {
  const state = reactive({});
  /* The form keeps the incomplete draft; the map keeps the last valid value. */
  const draft = reactive({ count: '', distance: '', editing: '', value: '', error: '', showError: false });
  const targetError = computed(() => draft.showError ? draft.error : '');
  const meterOffset = ref(0);
  let slideOrigin;
  const prefs = computed(() => state.preferences);
  const timeFormat = computed(() => prefs.value.timeFormat ?? 'clock');
  const paces = computed(() => prefs.value.view === 'paces');
  const calculator = computed(() => prefs.value.view === 'pace');
  const times = computed(() => prefs.value.view === 'times');
  const inTables = computed(() => prefs.value.view === 'tables');
  const onTrack = computed(() => !calculator.value && !paces.value && !times.value);
  const raceDraft = ref(null);
  const raceOptions = reactive(readRaceOptions(loadRaceOptions(browser)));
  watch(raceOptions, () => persistRaceOptions(browser, raceOptions));
  const raceForm = computed(() => raceDraft.value ?? prefs.value.race ?? exampleRace);

  function editRace(patch, action = 'draft') {
    const form = { ...raceForm.value, ...patch };
    const entry = readRace(form);
    raceDraft.value = action === 'draft' || !entry ? form : null;
    if (entry) prefs.value.race = entry;
    else if (Object.hasOwn(methods, patch.method)) {
      prefs.value.race = { ...prefs.value.race, method: patch.method };
    } else return;
    save(action);
  }

  function finishRace() {
    if (!raceDraft.value || !readRace(raceDraft.value)) return;
    raceDraft.value = null;
    save();
  }
  const paceDraft = ref(null);
  function resetPaceDraft() {
    paceDraft.value = null;
  }
  const paceForm = computed(() => paceDraft.value ?? prefs.value.calculation);
  const calculation = computed(() => calculatePace(paceForm.value));
  const calculatorFields = computed(() => {
    const form = paceForm.value;
    if (!form) return [];
    return paceFields.map(field => {
      const result = field.id === form.mode;
      const value = result ? paceResult(calculation.value?.entry) : String(form[field.id]);
      const unit = field.id === 'time' && !/^\d+:\d\d:/.test(value) ? 'min:seg' : field.unit;
      const buttons = result ? [] : adjustments(field.steps, change => stepPaceField(field.id, value, change) !== null);
      return { ...field, result, value, unit, adjustments: buttons, error: result ? '' : paceFieldError(field.id, value) };
    }).sort((a, b) => a.result - b.result);
  });
  const calculationSummary = computed(() => {
    const field = calculatorFields.value.find(item => item.result);
    return field?.value ? field.label + ' ' + field.value + ' ' + field.unit : '';
  });
  const table = computed(() => PACE_TABLES[prefs.value.paceTable ?? 0]);
  const km = computed(() => prefs.value.view === 'km');
  const length = computed(() => LAP_LENGTHS[state.plan.lane]);
  const anchors = computed(() => state.calibration[state.plan.lane]);
  const corners = computed(() => cornerStations(state.plan.lane, length.value, anchors.value));
  const corner = computed(() => corners.value.indexOf(state.plan.start));
  const locate = station => describeTrackPoint(state.plan.lane, station, length.value, anchors.value);
  const opposite = computed(() => mirroredStartOffset(state.plan.start, length.value, anchors.value));
  const walkMode = computed(() => prefs.value.walkMode);
  const walkMax = computed(() => {
    const longestArc = Math.max(opposite.value, length.value - opposite.value);
    if (walkMode.value === 'auto' || walkMode.value === 'origin') return Math.ceil(length.value / 2);
    return Math.ceil(walkMode.value === 'forward' ? longestArc : longestArc / 2);
  });
  const walkLimit = computed(() => {
    const limit = prefs.value.walkLimit;
    if (limit === null && walkMode.value === 'auto') return null;
    return Math.min(limit ?? DEFAULT_WALK_LIMIT, walkMax.value);
  });
  const byLaps = computed(() => !km.value && !!prefs.value.laps);
  const session = computed(() => {
    const { distance, distanceCount, optimize } = trainingInputs(prefs.value, state.plan.lane);
    const target = prefs.value.lookup ?? state.plan.target;
    return buildDistanceSession({ ...state.plan, target }, distance, distanceCount, optimize, {
      walkMode: walkMode.value, walkLimit: walkLimit.value, oppositeOffset: opposite.value,
    });
  });
  const firstWalk = computed(() => session.value.rows.find(r => r.walkDistance > 0));
  const defaultRun = computed(() => {
    if (km.value || session.value.rows.length === 1) return 0;
    return (firstWalk.value?.index ?? 0) + 1;
  });
  const blockedWalk = computed(() => session.value.rows.find(r => r.requestedWalk && !r.walkDistance));
  const requiredLimit = computed(() => blockedWalk.value ? Math.ceil(Math.abs(blockedWalk.value.requestedWalk) - 1e-8) : 0);
  const row = computed(() => session.value.rows[0]);
  const planDistance = computed(() => {
    const { distance, laps } = row.value;
    if (byLaps.value) return formatTrackDistance(distance, length.value) + ' · ' + formatMeters(distance) + ' m';
    const route = laps ? formatTrackDistance(distance, length.value) : formatMeters(distance) + ' m';
    return route + (session.value.rows.length > 1 ? ' por repetición' : '');
  });
  const planFinish = computed(() => {
    if (!row.value.remainder) return 'Terminas donde sales.';
    const label = session.value.rows.length > 1 ? 'Primera meta' : 'Meta';
    return label + ' en la ' + locate(row.value.finish).toLowerCase() + '.';
  });
  const noWalkReason = computed(() => {
    if (!prefs.value.optimize || firstWalk.value) return '';
    if (!row.value.remainder) return 'Cada repetición termina en la salida.';
    if (walkLimit.value === 0) return 'El límite de 0 m impide caminar entre repeticiones.';
    if (blockedWalk.value) return 'La caminata supera el límite de ' + walkLimit.value + ' m.';
    return session.value.autoRoute ? 'Con estos ajustes conviene salir desde cada meta.'
      : 'Las metas ya coinciden con las salidas elegidas.';
  });
  const countValid = computed(() => Number.isInteger(+draft.count) && +draft.count >= 1 && +draft.count <= 50);
  const sliderCount = computed(() => Math.min(prefs.value.distanceCount, countSliderMax));
  const distanceValid = computed(() => byLaps.value || (+draft.distance >= 1 && +draft.distance <= 10000 && Number.isInteger(+draft.distance * 10)));
  const validRoute = computed(() => byLaps.value || (countValid.value && distanceValid.value));
  const kmDraft = ref(null);
  const kmDistance = computed(() => kmDraft.value ?? String(+(prefs.value.kilometers / 1000).toFixed(4)));
  const kmError = computed(() => kilometerError(kmDistance.value));
  const validTime = computed(() => (km.value ? !kmError.value : validRoute.value) && !draft.error);
  const kmLapSummary = computed(() => {
    if (kmError.value) return null;
    const meters = prefs.value.kilometers;
    const laps = Math.floor(meters / length.value);
    const extra = mod(meters, length.value);
    return {
      laps, extra, total: formatMeters(meters) + ' m',
      lane: laneNames[state.plan.lane],
    };
  });
  const kmField = computed(() => {
    const field = paceFields.find(item => item.id === 'distance');
    return { ...field, label: 'Distancia total', inline: true, value: kmDistance.value,
      adjustments: adjustments(field.steps, delta => nextKilometers(delta) !== null) };
  });
  const run = computed(() => {
    if (!km.value) return row.value;
    const distance = prefs.value.kilometers;
    return { distance, seconds: distance * row.value.pace / 1000 };
  });
  const runMeters = computed(() => run.value.distance);
  const totalMeters = computed(() => km.value ? run.value.distance : session.value.workDistance);
  const totalSeconds = computed(() => km.value ? run.value.seconds : session.value.targetSeconds);
  const routeSummary = computed(() => {
    const lane = laneNames[state.plan.lane];
    const repeated = !km.value && session.value.rows.length > 1;
    const unit = km.value ? 'km' : 'm';
    if (km.value ? kmError.value : !validRoute.value) {
      return { lane, repeated, unit, distance: '—', laps: '—', remainder: '', breakdown: '—' };
    }
    // A series restarts the lap count on each repetition. Its total excludes walks.
    const meters = runMeters.value;
    const distance = km.value ? String(+(meters / 1000).toFixed(4)) : formatMeters(meters);
    const laps = km.value ? kmLapSummary.value.laps : row.value.laps;
    const extra = km.value ? kmLapSummary.value.extra : row.value.remainder;
    const breakdown = laps ? formatTrackDistance(meters, length.value) : 'Menos de una vuelta';
    return {
      lane, repeated, unit,
      distance, count: repeated ? session.value.rows.length : null,
      laps, remainder: extra ? (laps ? '+ ' : '') + formatMeters(extra) + ' m' : laps === 1 ? 'completa' : 'completas',
      breakdown: repeated ? breakdown + ' por rep.' : breakdown,
    };
  });
  const lapSeconds = computed(() => row.value.seconds * length.value / row.value.distance);
  const repetitionSummary = computed(() => {
    if (!validTime.value) return '—';
    return timeFormat.value === 'seconds' ? formatSeconds(row.value.seconds) + ' s' : formatTime(row.value.seconds);
  });
  const shortRun = computed(() => !km.value && validRoute.value && row.value.distance < length.value);
  const splitLength = computed(() => shortRun.value ? Math.min(100, row.value.distance) : length.value);
  const splits = computed(() => validTime.value ? lapSplits(run.value, splitLength.value) : []);
  const presets = computed(() => seriesPresets(length.value));
  const custom = computed(() => prefs.value.customDistances.filter(d => !presets.value.includes(d) && d !== prefs.value.distance));
  const paceValue = computed(() => {
    if (draft.editing === 'pace') return draft.value;
    if (draft.error) return '';
    const { target } = session.value.plan;
    if (target.mode === 'pace') return target.pace;
    return km.value || distanceValid.value ? formatTime(Math.round(row.value.pace)) : '';
  });
  const secondsValue = computed(() => {
    if (draft.editing === 'seconds') return draft.value;
    if (draft.error) return '';
    const { target } = session.value.plan;
    return target.mode === 'seconds' ? target.seconds : distanceValid.value ? +row.value.seconds.toFixed(3) : '';
  });
  const repetitionTime = computed(() => {
    const seconds = secondsValue.value;
    if (draft.editing === 'seconds' || seconds === '') return seconds;
    const precision = byLaps.value ? 10 : 1;
    const displayed = session.value.plan.target.mode === 'pace' && seconds >= 1
      ? Math.round(seconds * precision) / precision : seconds;
    return timeFormat.value === 'clock' ? paceClock(displayed) : displayed;
  });
  const targetFields = computed(() => {
    const fields = [
      { id: 'pace', label: 'Ritmo objetivo', unit: 'min/km', value: paceValue.value, example: '5:00' },
    ];
    if (!km.value) fields.push({
      id: 'seconds', label: byLaps.value ? 'Tiempo total' : 'Tiempo por repetición', value: repetitionTime.value,
      unit: timeFormat.value === 'clock' ? 'min:seg' : 's', example: timeFormat.value === 'clock' ? '1:30' : '90',
    });
    return fields.map(field => {
      const { steps } = paceFields.find(item => item.id === (field.id === 'pace' ? 'pace' : 'time'));
      return { ...field, steps, adjustments: adjustments(steps, change => nextTarget(field.id, change) !== null) };
    });
  });

  let lastLaps;
  function restore(data) {
    lastLaps = undefined;
    kmDraft.value = null;
    Object.assign(state, data);
    raceDraft.value = null;
    resetPaceDraft();
    const { distance, distanceCount } = prefs.value;
    Object.assign(draft, { distance, count: distanceCount, editing: '', error: '' });
    meterOffset.value = 0;
  }

  function paceFromRun() {
    const { distance, seconds } = run.value;
    return calculatePace({
      mode: 'pace', distance: (distance / 1000).toFixed(4), time: paceClock(seconds, true),
    }).entry;
  }

  function loadLocal() {
    try {
      const saved = browser.localStorage.getItem(storageKey);
      if (saved) {
        const { recents, ...data } = readPackage(saved, { local: true });
        restore(data);
        return recentWorkouts(recents, inTables.value ? null : workout(state));
      }
    } catch {
      notify('No se pudo recuperar la sesión guardada.');
    }
    restore(example());
    Object.assign(prefs.value, { view: 'pace', calculation: paceFromRun() });
    return recentWorkouts([], null);
  }

  const history = loadLocal();
  const past = ref(history.items);
  const savedFavorites = ref(loadFavorites(browser));
  const currentCalculation = computed(() => {
    if (inTables.value) return prefs.value.reference;
    if (times.value) return readRace(raceForm.value);
    if (paces.value) return { view: 'paces', key: table.value.key };
    if (calculator.value) return calculation.value?.entry;
    return validTime.value ? workout(state) : null;
  });
  const currentFavorite = computed(() => times.value
    ? readFavorite(currentCalculation.value, raceOptions) ?? null : currentCalculation.value);
  const favoriteKeys = computed(() => new Set(savedFavorites.value.map(favoriteKey)));
  const favorites = computed(() => savedFavorites.value.map(entry => ({
    ...describeFavorite(entry), key: favoriteKey(entry), starred: true,
  })));
  const recent = computed(() => {
    const active = workout(state);
    return past.value.filter(item => !sameWorkout(item, active)).map(entry => ({
      ...describeWorkout(entry), key: favoriteKey(entry), starred: isFavorite(entry),
    }));
  });
  function isFavorite(entry) {
    return !!entry && favoriteKeys.value.has(favoriteKey(readFavorite(entry, raceOptions)));
  }
  function refreshFavorites() {
    savedFavorites.value = loadFavorites(browser);
  }
  function toggleFavorite(value = currentFavorite.value) {
    const entry = readFavorite(value, raceOptions);
    if (!entry) return false;
    const key = favoriteKey(entry);
    const entries = favoriteKeys.value.has(key)
      ? savedFavorites.value.filter(item => favoriteKey(item) !== key)
      : [entry, ...savedFavorites.value];
    if (!persistFavorites(browser, entries)) return false;
    savedFavorites.value = entries;
    history.settle();
    return true;
  }

  function loadLink() {
    const params = new URLSearchParams(browser.location.hash.slice(1));
    if (params.has('tables')) {
      const raw = params.get('tables');
      let reference;
      try { if (raw.length < 1024) reference = readTable(JSON.parse(raw)); } catch { /* Invalid link */ }
      if (!reference) {
        notify('El enlace de tablas no es válido.');
        return false;
      }
      Object.assign(prefs.value, { view: 'tables', reference });
      return true;
    }
    if (params.has('times')) {
      const race = readRace({ ...Object.fromEntries(params), detailed: params.get('detailed') === 'true' });
      if (!race) {
        notify('El enlace de tiempos no es válido.');
        return false;
      }
      raceDraft.value = null;
      Object.assign(prefs.value, { view: 'times', race });
      past.value = history.update(race, 'switch');
      return true;
    }
    if (params.has('pace')) {
      const result = calculatePace({ ...Object.fromEntries(params), mode: params.get('solve') });
      if (!result) {
        notify('El enlace de pace no es válido.');
        return false;
      }
      resetPaceDraft();
      Object.assign(prefs.value, { view: 'pace', calculation: result.entry });
      past.value = history.update(result.entry, 'switch');
      return true;
    }
    const index = PACE_TABLES.findIndex(item => item.key === params.get('ritmos'));
    if (index >= 0) {
      Object.assign(prefs.value, { view: 'paces', paceTable: index });
      return true;
    }
    const shared = params.get('session');
    if (!shared) return false;
    try {
      const data = readPackage(shared);
      if (prefs.value.race && data.preferences.view !== 'times') data.preferences.race = prefs.value.race;
      restore(data);
      if (!paces.value && !inTables.value) past.value = history.update(workout(state), 'switch');
      notify('Vista compartida cargada.');
      return true;
    } catch {
      notify('El enlace no es válido. Se conserva tu sesión.');
      return false;
    }
  }

  loadLink();

  function snapshot() {
    return { version: 1, ...state, preferences: readPreferences(prefs.value) };
  }

  function shareParams() {
    if (inTables.value) return new URLSearchParams({ tables: JSON.stringify(prefs.value.reference) });
    if (paces.value) return new URLSearchParams({ ritmos: table.value.key });
    history.settle();
    if (times.value) {
      const { view, ...fields } = currentCalculation.value;
      return new URLSearchParams({ times: 1, ...fields });
    }
    if (calculator.value) {
      const { mode, derived, distance, time, pace } = calculation.value.entry;
      return new URLSearchParams({ solve: mode, ...(derived && { derived }), distance, time, pace });
    }
    const data = snapshot();
    // Older clients need the continuous distance and count, not the hidden series.
    if (prefs.value.laps) Object.assign(data.preferences, trainingInputs(prefs.value, state.plan.lane));
    delete data.preferences.customDistances;
    delete data.preferences.calculation;
    delete data.preferences.race;
    delete data.preferences.reference;
    return new URLSearchParams({ session: JSON.stringify(data) });
  }

  function save(action) {
    if (action !== 'clear' && !paces.value && !inTables.value && currentCalculation.value) {
      past.value = history.update(workout(state), action);
    }
    const data = { ...snapshot(), recents: past.value };
    const stored = persistSession(browser, storageKey, data);
    if (!stored) notify('No se pudo guardar la sesión. Usa Compartir para conservar un enlace.');
    return stored;
  }

  function recall(value) {
    const entry = readFavorite(value);
    if (!entry) return false;
    raceDraft.value = null;
    if (entry.view === 'tables') {
      Object.assign(prefs.value, { view: 'tables', reference: entry });
      return save('switch');
    }
    if (entry.view === 'times') {
      const { options, ...race } = entry;
      // Recent projections have no local options. Only favorites restore them.
      if (value.options) Object.assign(raceOptions, options);
      Object.assign(prefs.value, { view: 'times', race });
      return save('switch');
    }
    if (entry.view === 'pace') {
      resetPaceDraft();
      Object.assign(prefs.value, { view: 'pace', calculation: entry });
      return save('switch');
    }
    if (entry.view === 'paces') {
      history.settle();
      prefs.value.view = 'paces';
      prefs.value.paceTable = PACE_TABLES.findIndex(item => item.key === entry.key);
      return save();
    }
    const { lane, start, ...inputs } = entry;
    const preferences = readPreferences({
      ...prefs.value, laps: undefined, showTicks: true,
      ...(entry.view === 'all' && { timeFormat: undefined }),
      ...inputs,
    });
    // A lap count determines its own distance. Keep the separate series intact.
    if (entry.laps) {
      const { distance, distanceCount, optimize } = prefs.value;
      Object.assign(preferences, { distance, distanceCount, optimize });
    }
    restore({ plan: { ...state.plan, lane, start }, preferences });
    return save('switch');
  }

  function clearRecents() {
    past.value = history.clear();
    prefs.value.customDistances = [];
    return save('clear');
  }

  function resetPlan() {
    const { distance, distanceCount, lookup } = example().preferences;
    const preferences = { ...prefs.value, laps: undefined, distance, distanceCount, lookup, optimize: false };
    restore({ plan: { ...state.plan, lane: 0, start: 0 }, preferences });
    save('switch');
  }

  function chooseLane(lane, commit = true) {
    if (state.plan.lane === lane) return;
    const start = corner.value < 0
      ? adjacentStation(state.plan.lane, state.plan.start, lane, state.calibration)
      : cornerStations(lane, LAP_LENGTHS[lane], state.calibration[lane])[corner.value];
    state.plan.lane = lane;
    setStart(start, commit);
  }

  function setStart(station, commit = true) {
    // Rounding must not turn a valid point just before zero into a full lap.
    state.plan.start = +mod(Math.round(station * 10) / 10, length.value).toFixed(1);
    if (commit) save();
  }

  function setLapMode(enabled) {
    if (!inTables.value && !km.value && byLaps.value === enabled) return;
    // Leave the kilometer view and select the requested workout in one history entry.
    kmDraft.value = null;
    prefs.value.view = 'all';
    if (enabled && !prefs.value.laps) {
      const exact = prefs.value.distance / length.value;
      prefs.value.laps = lastLaps ?? (Number.isInteger(exact) && exact <= MAX_LAPS ? exact : 1);
    } else if (!enabled && prefs.value.laps) {
      lastLaps = prefs.value.laps;
      delete prefs.value.laps;
    }
    save('switch');
  }

  function setLaps(laps) {
    if (!byLaps.value || !Number.isInteger(laps) || laps < 1 || laps > MAX_LAPS) return;
    prefs.value.laps = laps;
    save('count');
  }

  function changeReference(value) {
    const next = readTable(value);
    if (!next || !inTables.value) return;
    prefs.value.reference = next;
    save();
  }

  function applyReference({ lane, meters, laps, distance, pace }, at) {
    // Apply the entire cell before saving so no intermediate workout enters history.
    const previousPace = row.value.pace;
    chooseLane(lane, false);
    const settings = { ...prefs.value, reference: { ...prefs.value.reference, lane, at } };
    if (distance && settings.reference.kind === 'series' && !settings.reference.compare) settings.reference.start = distance;
    const previousLaps = settings.laps ?? lastLaps;
    if (laps > MAX_LAPS) meters = laps * length.value;
    if (meters) {
      settings.view = 'km';
      settings.kilometers = meters;
    } else {
      settings.view = 'all';
      if (distance) {
        delete settings.laps;
        settings.distance = distance;
      } else settings.laps = laps;
    }
    // The reference pace can be fractional for a custom finish time.
    // Keep the precise time internally, rounding only the visible pace.
    const targetPace = pace ?? previousPace;
    const base = trainingInputs(settings, lane).distance;
    const targetSeconds = targetPace * base / 1000;
    settings.lookup = Number.isInteger(targetPace) && targetPace >= 1 && targetPace <= 5999
      ? lookupTarget('pace', formatTime(targetPace))
      : lookupTarget('seconds', Math.max(0.1, Math.min(36000, targetSeconds)));
    restore({ preferences: readPreferences(settings) });
    lastLaps = previousLaps;
    save('switch');
  }

  function runMetersFromKm(text) {
    return +(readField('distance', text) * 1000).toFixed(1);
  }

  function kilometerError(text) {
    return validRunMeters(runMetersFromKm(text)) ? '' : 'Escribe de 0.001 a 100 km con hasta 4 decimales.';
  }

  function setKilometers(text, action = 'preset') {
    if (action === 'draft') kmDraft.value = text;
    const meters = runMetersFromKm(text);
    if (!validRunMeters(meters)) return;
    if (action !== 'draft') kmDraft.value = null;
    prefs.value.kilometers = meters;
    save(action);
  }

  function finishKilometers() {
    if (kmDraft.value === null || kmError.value) return;
    kmDraft.value = null;
    save();
    history.settle();
  }

  function nextKilometers(delta) {
    const next = stepPaceField('distance', kmDistance.value, delta);
    return next !== null && !kilometerError(next) ? next : null;
  }

  function adjustKilometers(id, delta) {
    const next = nextKilometers(delta);
    if (next !== null) setKilometers(next, 'step');
  }

  function setCount(value, editing = false) {
    draft.count = value;
    if (!countValid.value) return;
    prefs.value.distanceCount = +value;
    save(editing ? 'draft' : 'count');
  }

  function rememberDistance() {
    if (distanceValid.value) state.preferences = readPreferences(prefs.value);
  }

  function setDistance(value, action = 'distance') {
    draft.distance = value;
    if (!distanceValid.value) return;
    prefs.value.distance = +value;
    if (action === 'preset') rememberDistance();
    save(action);
  }

  function stepDistance(direction, largeStep) {
    adjustMeters(direction * (largeStep ? 10 : 1));
  }

  function adjustMeters(change) {
    setDistance(Math.min(10000, Math.max(1, +(prefs.value.distance + change).toFixed(1))));
  }

  function slideMeters(offset) {
    if (!meterOffset.value) slideOrigin = prefs.value.distance;
    meterOffset.value = offset;
    setDistance(Math.max(1, Math.min(10000, +(slideOrigin + offset).toFixed(1))), 'draft');
  }

  function finishSlide() {
    meterOffset.value = 0;
    rememberDistance();
    save();
  }

  function editTarget(mode, value) {
    draft.editing = mode === 'clock' ? 'seconds' : mode;
    draft.value = value;
    draft.showError = false;
    try {
      prefs.value.lookup = lookupTarget(mode, value);
      draft.error = '';
      save('draft');
    } catch {
      draft.error = mode === 'pace' ? 'Usa un ritmo de 0:01 a 99:59.'
        : mode === 'clock' ? 'Usa 1:30 o 130. Los segundos van de 00 a 59.'
        : 'Escribe entre 0.1 y 36,000 segundos.';
    }
  }

  function nextTarget(id, change) {
    if (!km.value && !distanceValid.value && session.value.plan.target.mode !== id) return null;
    return stepTarget(id, row.value[id], change);
  }

  function adjustTarget(id, change) {
    const target = nextTarget(id, change);
    if (!target) return;
    prefs.value.lookup = target;
    Object.assign(draft, { editing: '', error: '' });
    save();
  }

  function setTimeFormat(format) {
    if (format === timeFormat.value) return;
    prefs.value.timeFormat = format;
    if (draft.editing === 'seconds') {
      if (draft.error) editTarget(format, draft.value);
      finishTarget();
    }
    save();
  }

  function selectTable(index) {
    prefs.value.paceTable = index;
    save();
  }

  function toggleOptimization() {
    prefs.value.optimize = !prefs.value.optimize;
    save();
  }

  function setWalkMode(mode) {
    prefs.value.walkMode = mode;
    save();
  }

  function limitWalk(enabled) {
    prefs.value.walkLimit = enabled ? Math.ceil(session.value.autoRoute.maxWalk) : null;
    save();
  }

  function allowWalk() {
    if (!blockedWalk.value) return;
    prefs.value.walkLimit = requiredLimit.value;
    save();
  }

  function editCalculation(id, value) {
    const form = paceForm.value;
    if (id === 'mode') {
      if (value === form.mode || !paceFields.some(field => field.id === value)) return;
      const entry = calculation.value?.entry;
      paceDraft.value = entry
        ? { ...entry, mode: value, derived: entry.derived ?? entry.mode }
        : { ...form, mode: value, derived: value, [form.mode]: '' };
      return;
    }
    if (id === form.mode) return;
    paceDraft.value = { ...form, derived: form.mode, [id]: value };
  }

  function finishCalculation() {
    if (!paceDraft.value || !calculation.value) return;
    prefs.value.calculation = calculation.value.entry;
    paceDraft.value = null;
    save();
  }

  function setCalculationField(id, value) {
    editCalculation(id, value);
    finishCalculation();
  }

  function adjustCalculation(id, change) {
    if (!calculator.value || id === paceForm.value.mode) return;
    const next = stepPaceField(id, paceForm.value[id], change);
    if (next !== null) setCalculationField(id, next);
  }

  function changeView(view, fromTraining = false) {
    if (view === prefs.value.view) return;
    kmDraft.value = null;
    resetPaceDraft();
    raceDraft.value = null;
    if (view === 'times') prefs.value.race ??= { ...exampleRace };
    if (view === 'tables') prefs.value.reference ??= readTable({ kind: 'distance', group: 'Todas', lane: state.plan.lane });
    if (view === 'pace' && (fromTraining || !prefs.value.calculation)) {
      prefs.value.calculation = paceFromRun();
    }
    // A seconds draft belongs to the repetition field, which is hidden in km mode.
    if (draft.editing === 'seconds') Object.assign(draft, { editing: '', error: '' });
    history.settle();
    prefs.value.view = view;
    save();
  }

  function finishTarget() {
    // Keep a pointer action stable: inserting an error before mouseup can move
    // the button away from the pointer and swallow the user's click.
    draft.showError = !!draft.error;
    if (!draft.error && draft.editing) {
      draft.editing = '';
      save();
      history.settle();
    }
  }

  return {
    state, prefs, draft, km, length, anchors, corners, lanes: LAP_LENGTHS, laneNames, routeSummary,
    planDistance, planFinish, byLaps, maxLaps: MAX_LAPS, setLapMode, setLaps,
    kmField, kmLapSummary, kmError, kilometerError, setKilometers, finishKilometers, adjustKilometers,
    presets, custom, recent, meterOffset,
    times, raceForm, raceOptions, editRace, finishRace, adjustments, inTables, changeReference, applyReference,
    paces, table, tables: PACE_TABLES, selectTable,
    calculator, onTrack, paceForm, paceFields, calculatorFields, calculation, calculationSummary, repetitionTime,
    editCalculation, finishCalculation, setCalculationField, adjustCalculation,
    walkMode, walkMax, walkLimit, firstWalk, defaultRun, noWalkReason, blockedWalk, requiredLimit,
    toggleOptimization, setWalkMode, limitWalk, allowWalk,
    session, row, countValid, distanceValid, validRoute, validTime, shortRun, splitLength,
    runMeters, totalMeters, totalSeconds, lapSeconds, repetitionSummary, splits, paceValue, secondsValue,
    targetFields, targetError, timeFormat, setTimeFormat, editTarget, finishTarget, adjustTarget,
    countSliderMax, sliderCount, setCount, setDistance, stepDistance, adjustMeters,
    rememberDistance, slideMeters, finishSlide, changeView, chooseLane, setStart,
    resetPlan, snapshot, loadLink, shareParams, save,
    favorites, currentCalculation, currentFavorite, isFavorite, toggleFavorite, refreshFavorites,
    recall, clearRecents, settleWorkout: history.settle,
  };
}
