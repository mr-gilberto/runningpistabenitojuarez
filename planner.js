import { computed, reactive, ref } from './vendor/vue.esm-browser.prod.js';
import { DEFAULT_PLAN, LAP_LENGTHS, buildDistanceSession, formatTime, lapSplits, lookupTarget, mod } from './core.js';
import { cornerStations, defaultCalibration, mirroredStartOffset } from './map.js';
import { readPreferences, QUICK_DISTANCES } from './preferences.js';
import { persistSession, readPackage, storageKey } from './persistence.js';

function example() {
  return {
    plan: { ...DEFAULT_PLAN, lane: 0 },
    calibration: defaultCalibration(),
    preferences: readPreferences({ distance: 1000, lookup: lookupTarget('pace', '3:30') }),
  };
}

export function usePlanner(browser, notify) {
  const state = reactive({});
  /* The form keeps the incomplete draft; the map keeps the last valid value. */
  const draft = reactive({ count: '', distance: '', editing: '', value: '', error: '' });
  const meterOffset = ref(0);
  let slideOrigin;
  const prefs = computed(() => state.preferences);
  const km = computed(() => prefs.value.view === 'km');
  const length = computed(() => LAP_LENGTHS[state.plan.lane]);
  const anchors = computed(() => state.calibration[state.plan.lane]);
  const corners = computed(() => cornerStations(state.plan.lane, length.value, anchors.value));
  const corner = computed(() => corners.value.indexOf(state.plan.start));
  const session = computed(() => {
    const { lookup, distance, distanceCount, optimize, walkLimit } = prefs.value;
    const target = lookup ?? state.plan.target;
    const oppositeOffset = mirroredStartOffset(state.plan.start, length.value, anchors.value);
    return buildDistanceSession({ ...state.plan, target }, distance, distanceCount, optimize, { walkLimit, oppositeOffset });
  });
  const row = computed(() => session.value.rows[0]);
  const countValid = computed(() => Number.isInteger(+draft.count) && +draft.count >= 1 && +draft.count <= 50);
  const distanceValid = computed(() => +draft.distance >= 1 && +draft.distance <= 10000 && Number.isInteger(+draft.distance * 10));
  const validRoute = computed(() => countValid.value && distanceValid.value);
  const validTime = computed(() => (km.value || validRoute.value) && !draft.error);
  const run = computed(() => {
    if (!km.value) return row.value;
    const distance = prefs.value.kilometers;
    return { distance, seconds: distance * row.value.pace / 1000 };
  });
  const totalMeters = computed(() => km.value ? run.value.distance : session.value.workDistance);
  const totalSeconds = computed(() => km.value ? run.value.seconds : session.value.targetSeconds);
  const lapSeconds = computed(() => row.value.seconds * length.value / row.value.distance);
  const splits = computed(() => validTime.value ? lapSplits(run.value, length.value) : []);
  const presets = computed(() => [...QUICK_DISTANCES.slice(0, 3), length.value, ...QUICK_DISTANCES.slice(3)]);
  const recent = computed(() => prefs.value.customDistances.filter(d => !presets.value.includes(d) && d !== prefs.value.distance));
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

  function restore(data) {
    Object.assign(state, data);
    const { distance, distanceCount } = prefs.value;
    Object.assign(draft, { distance, count: distanceCount, editing: '', error: '' });
    meterOffset.value = 0;
  }

  function loadLink() {
    const shared = new URLSearchParams(browser.location.hash.slice(1)).get('session');
    if (!shared) return false;
    try {
      restore(readPackage(shared));
      notify('Vista compartida cargada.');
      return true;
    } catch {
      notify('El enlace no es válido. Se conserva tu sesión.');
      return false;
    }
  }

  if (!loadLink()) {
    try {
      const saved = browser.localStorage.getItem(storageKey);
      if (saved) {
        const data = readPackage(saved);
        data.preferences.view = 'all';
        restore(data);
      } else restore(example());
    } catch {
      restore(example());
      notify('No se pudo recuperar la sesión guardada.');
    }
  }

  function snapshot() {
    return { version: 1, ...state, preferences: readPreferences(prefs.value) };
  }

  function save() {
    if (!persistSession(browser, storageKey, snapshot())) notify('No se pudo guardar la sesión. Usa Compartir para conservar un enlace.');
  }

  function resetPlan() {
    const { distance, distanceCount, lookup } = example().preferences;
    const preferences = { ...prefs.value, distance, distanceCount, lookup, optimize: false };
    restore({ plan: { ...state.plan, lane: 0, start: 0 }, preferences });
    save();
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

  function setCount(value) {
    draft.count = value;
    if (!countValid.value) return;
    prefs.value.distanceCount = +value;
    save();
  }

  function rememberDistance() {
    if (distanceValid.value) state.preferences = readPreferences(prefs.value);
  }

  function setDistance(value, remember = false) {
    draft.distance = value;
    if (!distanceValid.value) return;
    prefs.value.distance = +value;
    if (remember) rememberDistance();
    save();
  }

  function stepDistance(direction, largeStep) {
    const next = prefs.value.distance + direction * (largeStep ? 10 : 1);
    setDistance(Math.min(10000, Math.max(1, +next.toFixed(1))));
  }

  function slideMeters(offset) {
    if (!meterOffset.value) slideOrigin = prefs.value.distance;
    meterOffset.value = offset;
    setDistance(Math.max(1, Math.min(10000, +(slideOrigin + offset).toFixed(1))));
  }

  function finishSlide() {
    meterOffset.value = 0;
    rememberDistance();
  }

  function editTarget(mode, value) {
    draft.editing = mode;
    draft.value = value;
    try {
      prefs.value.lookup = lookupTarget(mode, value);
      draft.error = '';
      save();
    } catch {
      draft.error = mode === 'pace' ? 'Escribe el ritmo como 5:30 o 530.' : 'Escribe entre 0.1 y 36,000 segundos por repetición.';
    }
  }

  function changeView(view) {
    if (view === prefs.value.view) return;
    // A seconds draft belongs to the repetition field, which is hidden in km mode.
    if (draft.editing === 'seconds') Object.assign(draft, { editing: '', error: '' });
    prefs.value.view = view;
    save();
  }

  function finishTarget() {
    // Keep a pointer action stable: inserting an error before mouseup can move
    // the button away from the pointer and swallow the user's click.
    if (!draft.error) draft.editing = '';
  }

  return {
    state, prefs, draft, km, length, anchors, corners, corner, session, row, countValid, distanceValid, validRoute,
    validTime, totalMeters, totalSeconds, lapSeconds, splits, presets, recent, meterOffset, paceValue, secondsValue, editTarget, finishTarget, setCount,
    setDistance, stepDistance, rememberDistance, slideMeters, finishSlide, changeView, chooseLane, setStart, resetPlan, snapshot, loadLink, save,
  };
}
