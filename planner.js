import { computed, reactive, ref } from './vendor/vue.esm-browser.prod.js';
import { DEFAULT_PLAN, DEFAULT_WALK_LIMIT, LAP_LENGTHS, buildDistanceSession, formatTime, lapSplits, lookupTarget, mod, stepTarget } from './core.js';
import { cornerStations, defaultCalibration, mirroredStartOffset } from './map.js';
import { PACE_TABLES } from './pace-tables.js';
import { calculatePace, paceClock, paceFields, paceFieldError, paceResult, stepPaceField } from './pace-calculator.js';
import { readPreferences, DISTANCE_GROUPS } from './preferences.js';
import { loadFavorites, persistFavorites, persistSession, readPackage, storageKey } from './persistence.js';
import { describeWorkout, recentWorkouts, sameWorkout, workout, workoutKey } from './recent-workouts.js';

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
  const timeFormat = ref('clock');
  const targetError = computed(() => draft.showError ? draft.error : '');
  const meterOffset = ref(0);
  let slideOrigin;
  const prefs = computed(() => state.preferences);
  const paces = computed(() => prefs.value.view === 'paces');
  const calculator = computed(() => prefs.value.view === 'pace');
  const onTrack = computed(() => !calculator.value && !paces.value);
  const paceDraft = ref(null);
  const paceForm = computed(() => paceDraft.value ?? prefs.value.calculation);
  const calculation = computed(() => calculatePace(paceForm.value));
  const calculatorFields = computed(() => {
    const form = paceForm.value;
    if (!form) return [];
    return paceFields.map(field => {
      const result = field.id === form.mode;
      const value = result ? paceResult(calculation.value?.entry) : form[field.id];
      const unit = field.id === 'time' && !/^\d+:\d\d:/.test(value) ? 'min:seg' : field.unit;
      const buttons = result ? [] : adjustments(field.steps, change => stepPaceField(field.id, value, change) !== null);
      return { ...field, result, value, unit, adjustments: buttons, error: result ? '' : paceFieldError(field.id, value) };
    }).sort((a, b) => Number(a.result) - Number(b.result));
  });
  const calculationHint = computed(() => {
    if (!calculation.value) return 'Completa los otros dos campos.';
    const { mode, distance, time, pace } = calculation.value.entry;
    if (mode === 'pace') return distance + ' km en ' + time;
    if (mode === 'time') return distance + ' km a ' + pace + ' min/km';
    return time + ' a ' + pace + ' min/km';
  });
  const table = computed(() => PACE_TABLES[prefs.value.paceTable ?? 0]);
  const km = computed(() => prefs.value.view === 'km');
  const length = computed(() => LAP_LENGTHS[state.plan.lane]);
  const anchors = computed(() => state.calibration[state.plan.lane]);
  const corners = computed(() => cornerStations(state.plan.lane, length.value, anchors.value));
  const corner = computed(() => corners.value.indexOf(state.plan.start));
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
  const session = computed(() => {
    const { lookup, distance, distanceCount, optimize } = prefs.value;
    const target = lookup ?? state.plan.target;
    return buildDistanceSession({ ...state.plan, target }, distance, distanceCount, optimize, {
      walkMode: walkMode.value, walkLimit: walkLimit.value, oppositeOffset: opposite.value,
    });
  });
  const firstWalk = computed(() => session.value.rows.find(r => r.walkDistance > 0));
  const defaultRun = computed(() => {
    if (km.value || prefs.value.distanceCount === 1) return 0;
    return (firstWalk.value?.index ?? 0) + 1;
  });
  const blockedWalk = computed(() => session.value.rows.find(r => r.requestedWalk && !r.walkDistance));
  const requiredLimit = computed(() => blockedWalk.value ? Math.ceil(Math.abs(blockedWalk.value.requestedWalk) - 1e-8) : 0);
  const row = computed(() => session.value.rows[0]);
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
  const distanceValid = computed(() => +draft.distance >= 1 && +draft.distance <= 10000 && Number.isInteger(+draft.distance * 10));
  const validRoute = computed(() => countValid.value && distanceValid.value);
  const validTime = computed(() => (km.value || validRoute.value) && !draft.error);
  const run = computed(() => {
    if (!km.value) return row.value;
    const distance = prefs.value.kilometers;
    return { distance, seconds: distance * row.value.pace / 1000 };
  });
  const runMeters = computed(() => run.value.distance);
  const totalMeters = computed(() => km.value ? run.value.distance : session.value.workDistance);
  const totalSeconds = computed(() => km.value ? run.value.seconds : session.value.targetSeconds);
  const lapSeconds = computed(() => row.value.seconds * length.value / row.value.distance);
  const shortRun = computed(() => !km.value && validRoute.value && row.value.distance < length.value);
  const splitLength = computed(() => shortRun.value ? Math.min(100, row.value.distance) : length.value);
  const splits = computed(() => validTime.value ? lapSplits(run.value, splitLength.value) : []);
  const shortcuts = computed(() => DISTANCE_GROUPS.find(group => group.name === prefs.value.shortcuts) ?? DISTANCE_GROUPS[0]);
  const presets = computed(() => [...shortcuts.value.meters, length.value].sort((a, b) => a - b));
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
    const displayed = session.value.plan.target.mode === 'pace' && seconds >= 1 ? Math.round(seconds) : seconds;
    return timeFormat.value === 'clock' ? paceClock(displayed) : displayed;
  });
  const targetFields = computed(() => {
    const fields = [
      { id: 'pace', label: 'Ritmo objetivo', unit: 'min/km', value: paceValue.value, example: '5:00' },
    ];
    if (!km.value) fields.push({
      id: 'seconds', label: 'Tiempo por repetición', value: repetitionTime.value,
      unit: timeFormat.value === 'clock' ? 'min:seg' : 's', example: timeFormat.value === 'clock' ? '1:30' : '90',
    });
    return fields.map(field => {
      const { steps } = paceFields.find(item => item.id === (field.id === 'pace' ? 'pace' : 'time'));
      return { ...field, steps, adjustments: adjustments(steps, change => nextTarget(field.id, change) !== null) };
    });
  });

  function restore(data) {
    Object.assign(state, data);
    paceDraft.value = null;
    const { distance, distanceCount } = prefs.value;
    Object.assign(draft, { distance, count: distanceCount, editing: '', error: '' });
    meterOffset.value = 0;
  }

  function loadLocal() {
    try {
      const saved = browser.localStorage.getItem(storageKey);
      if (saved) {
        const { recents, ...data } = readPackage(saved, { local: true });
        restore(data);
        return recentWorkouts(recents, workout(state));
      }
    } catch {
      notify('No se pudo recuperar la sesión guardada.');
    }
    restore(example());
    return recentWorkouts([], null);
  }

  const history = loadLocal();
  const past = ref(history.items);
  const recent = computed(() => {
    const active = workout(state);
    return past.value.filter(item => !sameWorkout(item, active)).map(describeWorkout);
  });
  const savedFavorites = ref(loadFavorites(browser));
  const favorites = computed(() => savedFavorites.value.map(entry => {
    if (entry.view !== 'paces') return describeWorkout(entry);
    const profile = PACE_TABLES.find(item => item.key === entry.key);
    return { entry, title: 'Tabla de ritmos', details: '10 km en ' + profile.time, target: profile.pace + '/km' };
  }));
  const currentFavorite = computed(() => {
    if (paces.value) return { view: 'paces', key: table.value.key };
    if (calculator.value) return calculation.value?.entry;
    return validTime.value ? workout(state) : null;
  });
  const favoriteKeys = computed(() => new Set(savedFavorites.value.map(workoutKey)));
  function isFavorite(entry) {
    return favoriteKeys.value.has(workoutKey(entry));
  }
  function refreshFavorites() {
    savedFavorites.value = loadFavorites(browser);
  }
  function toggleFavorite(entry = currentFavorite.value) {
    if (!entry) return false;
    const entries = isFavorite(entry)
      ? savedFavorites.value.filter(item => !sameWorkout(item, entry))
      : [entry, ...savedFavorites.value];
    if (!persistFavorites(browser, entries)) return false;
    savedFavorites.value = entries;
    history.settle();
    return true;
  }

  function loadLink() {
    const params = new URLSearchParams(browser.location.hash.slice(1));
    if (params.has('pace')) {
      const result = calculatePace({ ...Object.fromEntries(params), mode: params.get('solve') });
      if (!result) {
        notify('El enlace de pace no es válido.');
        return false;
      }
      paceDraft.value = null;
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
      restore(readPackage(shared));
      if (!paces.value) past.value = history.update(workout(state), 'switch');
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
    if (paces.value) return new URLSearchParams({ ritmos: table.value.key });
    history.settle();
    if (calculator.value) {
      const { mode, distance, time, pace } = calculation.value.entry;
      return new URLSearchParams({ solve: mode, distance, time, pace });
    }
    const data = snapshot();
    delete data.preferences.customDistances;
    delete data.preferences.calculation;
    return new URLSearchParams({ session: JSON.stringify(data) });
  }

  function save(action) {
    if (action !== 'clear' && !paces.value && currentFavorite.value) {
      past.value = history.update(workout(state), action);
    }
    const data = { ...snapshot(), recents: past.value };
    const stored = persistSession(browser, storageKey, data);
    if (!stored) notify('No se pudo guardar la sesión. Usa Compartir para conservar un enlace.');
    return stored;
  }

  function recall(entry) {
    if (entry.view === 'pace') {
      paceDraft.value = null;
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
    const preferences = readPreferences({ ...prefs.value, ...inputs });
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
    const preferences = { ...prefs.value, distance, distanceCount, lookup, optimize: false };
    restore({ plan: { ...state.plan, lane: 0, start: 0 }, preferences });
    save('switch');
  }

  function chooseLane(lane) {
    const start = corner.value < 0 ? mod(state.plan.start, LAP_LENGTHS[lane])
      : cornerStations(lane, LAP_LENGTHS[lane], state.calibration[lane])[corner.value];
    Object.assign(state.plan, { lane, start });
    save();
  }

  function setStart(station, commit = true) {
    // Rounding must not turn a valid point just before zero into a full lap.
    state.plan.start = +mod(Math.round(station * 10) / 10, length.value).toFixed(1);
    if (commit) save();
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
    timeFormat.value = format;
    if (draft.editing === 'seconds') {
      if (draft.error) editTarget(format, draft.value);
      finishTarget();
    }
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
    paceDraft.value = { ...paceForm.value, [id]: value };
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
    if (!calculator.value || paceForm.value.mode === id) return;
    const next = stepPaceField(id, paceForm.value[id], change);
    if (next !== null) setCalculationField(id, next);
  }

  function changeView(view, fromTraining = false) {
    if (view === prefs.value.view) return;
    paceDraft.value = null;
    if (view === 'pace' && (fromTraining || !prefs.value.calculation)) {
      const { distance, seconds } = run.value;
      prefs.value.calculation = calculatePace({
        mode: 'pace', distance: (distance / 1000).toFixed(4), time: paceClock(seconds, true),
      }).entry;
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
    state, prefs, draft, km, length, anchors, corners, lanes: LAP_LENGTHS,
    shortcuts, distanceGroups: DISTANCE_GROUPS, presets, custom, recent, meterOffset,
    paces, table, tables: PACE_TABLES, selectTable,
    calculator, onTrack, paceFields, paceForm, calculatorFields, calculation, calculationHint, repetitionTime,
    editCalculation, finishCalculation, setCalculationField, adjustCalculation,
    walkMode, walkMax, walkLimit, firstWalk, defaultRun, noWalkReason, blockedWalk, requiredLimit,
    toggleOptimization, setWalkMode, limitWalk, allowWalk,
    session, row, countValid, distanceValid, validRoute, validTime, shortRun, splitLength,
    runMeters, totalMeters, totalSeconds, lapSeconds, splits, paceValue, secondsValue,
    targetFields, targetError, timeFormat, setTimeFormat, editTarget, finishTarget, adjustTarget,
    countSliderMax, sliderCount, setCount, setDistance, stepDistance, adjustMeters,
    rememberDistance, slideMeters, finishSlide, changeView, chooseLane, setStart,
    resetPlan, snapshot, loadLink, shareParams, save,
    favorites, currentFavorite, isFavorite, toggleFavorite, refreshFavorites,
    recall, clearRecents, settleWorkout: history.settle,
  };
}
