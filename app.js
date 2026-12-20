import { createApp, defineAsyncComponent, computed, nextTick, onMounted, onUnmounted, ref, watch } from './vendor/vue.esm-browser.prod.js';
import { formatMeters, formatTime, formatTrackDistance } from './core.js';
import { TRACES, defaultAnchors, validateAnchors, nearestFraction, distanceAtFraction, describeTrackPoint, initialFromRunStart } from './map.js';
import { renderTrackMap, renderPreviewPosition } from './map-view.js?v=km-input';
import { finishCue, formatElapsed, walkInstruction } from './map-presentation.js?v=km-input';
import { advancePlayback, advanceCalculatorPlayback, calculatorPosition } from './playback.js';
import { pickerValue, pickerText, pickerColumns, wheelText, pickerHints, stepPicker } from './value-picker.js?v=table-fields';
import { usePlanner } from './planner.js?v=tables';
import { favoritesKey } from './persistence.js?v=tables';
import { useAnalytics } from './site-usage.js?v=tables';

import referenceTables from './table-planner.js';

const $ = id => document.getElementById(id);

function useTheme() {
  const root = document.documentElement;
  const theme = ref(root.dataset.theme);
  const colors = { actitu: '#111013', light: '#f5f6f8', dark: '#111316' };
  const themeColor = document.querySelector('meta[name="theme-color"]');
  themeColor.content = colors[theme.value];

  function setTheme(value) {
    theme.value = value;
    root.dataset.theme = value;
    themeColor.content = colors[value];
    try { localStorage.setItem('pista-bj-theme', value); } catch { /* Session only. */ }
  }
  return { theme, setTheme };
}

function useStepButtons(props) {
  let repeatTimer;
  let repeated = false;
  function stopAdjustment() {
    clearTimeout(repeatTimer);
  }
  function startAdjustment(event, change) {
    if (event.button !== 0 || !event.isPrimary) return;
    stopAdjustment();
    repeated = false;
    const button = event.currentTarget;
    button.setPointerCapture(event.pointerId);
    const start = performance.now();
    function repeat() {
      if (!button.isConnected || button.disabled || !button.hasPointerCapture(event.pointerId)) return;
      repeated = true;
      props.adjust(props.field.id, change);
      repeatTimer = setTimeout(repeat, performance.now() - start > 1400 ? 70 : 150);
    }
    repeatTimer = setTimeout(repeat, 400);
  }
  function clickAdjustment(event, change) {
    // A held pointer also fires click on release. Keyboard activation has detail zero.
    if (!repeated || !event.detail) props.adjust(props.field.id, change);
  }
  function stopWhenHidden() {
    if (document.hidden) stopAdjustment();
  }
  onMounted(() => {
    window.addEventListener('blur', stopAdjustment);
    document.addEventListener('visibilitychange', stopWhenHidden);
  });
  onUnmounted(() => {
    stopAdjustment();
    window.removeEventListener('blur', stopAdjustment);
    document.removeEventListener('visibilitychange', stopWhenHidden);
  });
  return { startAdjustment, stopAdjustment, clickAdjustment };
}

function useNumberWheel(props, { emit }) {
  const scroller = ref(null);
  const selected = computed(() => Math.floor(props.column.part));
  function choose(number) {
    const { min, max } = props.column;
    const index = Math.max(min, Math.min(max, number));
    scroller.value.scrollTop = (index - min) * scroller.value.firstElementChild.offsetHeight;
    if (selected.value !== index) emit('pick', index);
  }
  function onScroll() {
    const el = scroller.value;
    const { min, max } = props.column;
    const index = Math.round(el.scrollTop / el.firstElementChild.offsetHeight) + min;
    if (index !== selected.value && index >= min && index <= max) emit('pick', index);
  }
  let lastWheel = 0;
  let direction = 0;
  let pending = 0;
  function onWheel(event) {
    if (!event.deltaY || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const sign = Math.sign(event.deltaY);
    const row = scroller.value.firstElementChild.offsetHeight;
    // Respond to the first mouse tick immediately. Accumulate smaller trackpad
    // deltas within a gesture so each pixel doesn't advance a whole row.
    if (event.deltaMode || sign !== direction || event.timeStamp - lastWheel > 120) pending = row;
    else pending += Math.abs(event.deltaY);
    lastWheel = event.timeStamp;
    direction = sign;
    if (pending >= row) {
      pending %= row;
      choose(selected.value + sign);
    }
  }
  let drag;
  function startDrag(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { y: event.clientY, start: selected.value };
  }
  function moveDrag(event) {
    if (!drag || event.pointerType !== 'mouse' || !(event.buttons & 1)) return;
    const dy = drag.y - event.clientY;
    const el = scroller.value;
    if (!el.hasPointerCapture(event.pointerId)) {
      if (Math.abs(dy) < 5) return;
      // Capture on the column only after moving so a plain click still picks a row.
      el.setPointerCapture(event.pointerId);
    }
    choose(drag.start + Math.round(dy / el.firstElementChild.offsetHeight));
  }
  function stopDrag() {
    drag = null;
  }
  function onKey(event) {
    const { min, max } = props.column;
    const steps = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 };
    if (event.key === 'Home') choose(min);
    else if (event.key === 'End') choose(max);
    else if (Object.hasOwn(steps, event.key)) choose(selected.value + steps[event.key]);
    else return;
    event.preventDefault();
  }
  function optionText(index) {
    const { part, digits } = props.column;
    return index === selected.value && !Number.isInteger(part) ? String(part) : String(index).padStart(digits, '0');
  }
  onMounted(() => nextTick(() => choose(selected.value)));
  return { scroller, selected, choose, onScroll, onWheel, startDrag, moveDrag, stopDrag, onKey, optionText };
}

function useValuePicker(planner) {
  const picker = ref(null);
  const manual = ref(false);
  let preferManual = false;
  const text = ref('');
  const columns = ref([]);
  const value = computed(() => picker.value ? pickerValue(picker.value.kind, text.value) : NaN);
  const preview = computed(() => value.value > 0 ? pickerText(picker.value.kind, value.value) : '');
  const pickerError = computed(() => preview.value && picker.value.validate?.(preview.value));
  const pickerUnit = computed(() => picker.value.kind === 'time'
    ? (preview.value.split(':').length === 3 ? 'h:mm:ss' : 'min:seg') : picker.value.unit);
  const canScroll = computed(() => pickerColumns(picker.value.kind, value.value)
    .every(col => Math.floor(col.part) <= col.max));
  const manualField = computed(() => {
    const { kind, label, adjustments } = picker.value;
    return {
      id: kind, label,
      adjustments: adjustments.map(({ change, label }) => ({
        change, label, disabled: stepPicker(kind, text.value, change) === null,
      })),
    };
  });
  function adjustManual(kind, change) {
    const next = stepPicker(kind, text.value, change);
    if (next !== null) text.value = next;
  }
  const pickerHint = computed(() => {
    if (pickerError.value) return pickerError.value;
    if (!preview.value) return 'Revisa el valor. ' + pickerHints[picker.value.kind];
    if (manual.value && !canScroll.value) return 'Para este valor, usa la entrada manual.';
    if (manual.value) return pickerHints[picker.value.kind];
    return window.matchMedia('(pointer: fine)').matches
      ? 'Usa la rueda del mouse o arrastra los números.' : 'Desliza o toca un número.';
  });

  function prepareWheels() {
    columns.value = pickerColumns(picker.value.kind, value.value);
  }
  function pick(column, number) {
    column.part = number;
    text.value = wheelText(picker.value.kind, columns.value);
  }
  async function setManual(enabled) {
    manual.value = enabled;
    if (!enabled) {
      prepareWheels();
      if (!preview.value) text.value = wheelText(picker.value.kind, columns.value);
    }
    await nextTick();
    if (enabled) {
      $('picker-number').focus();
      $('picker-number').select();
    }
  }
  async function openPicker(kind, field, { apply, validate, list, wheelsFirst = false } = {}) {
    if (field.result) return;
    const adjustments = field.adjustments ?? [-1, 1].map(sign => kind === 'meters'
      ? { change: sign * 50, label: '50 m' } : { change: sign, label: '1' });
    picker.value = { kind, label: field.label, unit: field.unit, original: String(field.value), applyUnchanged: field.applyUnchanged, adjustments, apply, validate, list };
    text.value = picker.value.original;
    prepareWheels();
    manual.value = (!wheelsFirst && preferManual) || !canScroll.value || !(value.value > 0);
    await nextTick();
    $('value-dialog').showModal();
    if (manual.value) {
      $('picker-number').focus();
      $('picker-number').select();
    }
  }
  function acceptPicker() {
    const { kind, original, apply } = picker.value;
    if (!preview.value || pickerError.value) return;
    if (canScroll.value) preferManual = manual.value;
    if (picker.value.applyUnchanged || pickerValue(kind, original) !== value.value) {
      if (apply) apply(preview.value);
      else if (kind === 'count') planner.setCount(value.value);
      else if (kind === 'meters') planner.setDistance(value.value, 'preset');
      else if (['clock', 'seconds', 'rhythm'].includes(kind)) {
        planner.editTarget(kind === 'rhythm' ? 'pace' : kind, preview.value);
        planner.finishTarget();
      } else planner.setCalculationField(kind, preview.value);
    }
    $('value-dialog').close();
  }
  return { picker, manual, pickerText: text, columns, preview, canScroll, pickerHint, pickerUnit, pickerError,
    pick, setManual, manualField, adjustManual, openPicker, acceptPicker };
}

function setup() {
  const message = ref('');
  let noticeTimer;
  function notify(text, duration = 5000) {
    message.value = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { message.value = ''; }, duration);
  }

  const planner = usePlanner(window, notify);
  const { state, prefs, session, km, paces, calculator, onTrack, length, anchors, validRoute, setStart, save } = planner;
  const trainingView = ref('all');
  watch([onTrack, km, planner.inTables], () => {
    if (onTrack.value) trainingView.value = planner.inTables.value ? 'tables' : km.value ? 'km' : 'all';
  }, { immediate: true });
  const trackEvent = useAnalytics(window, () => prefs.value.view);
  const shareUrl = ref('');
  async function share() {
    const url = new URL(location.href);
    url.hash = planner.shareParams();
    try {
      await navigator.clipboard.writeText(url.href);
      trackEvent('share');
      shareUrl.value = '';
      notify(planner.inTables.value ? 'Enlace a la tabla copiado.' : planner.times.value ? 'Enlace a la proyección copiado.' : paces.value ? 'Enlace a la tabla de ritmos copiado.' : calculator.value
        ? 'Enlace al cálculo de pace copiado.' : 'Enlace copiado. Incluye el recorrido y el ritmo.');
    } catch {
      shareUrl.value = url.href;
      await nextTick();
      $('share-url').focus();
      $('share-url').select();
    }
  }

  const selection = ref(0); // Zero shows all repetitions.
  const selected = computed(() => (selection.value || session.value.rows.length) - 1);
  const current = computed(() => session.value.rows[selected.value]);
  const overview = computed(() => !km.value && !selection.value && session.value.rows.length > 1);
  const handleIndex = computed(() => km.value || overview.value ? 0 : selected.value);
  const locate = station => describeTrackPoint(state.plan.lane, station, length.value, anchors.value);
  const startZone = computed(() => locate(overview.value ? state.plan.start : current.value.start));
  const finishZone = computed(() => locate(current.value.finish));
  const routeTitle = computed(() => {
    const distance = overview.value ? session.value.workDistance : current.value.distance;
    const seconds = overview.value ? session.value.targetSeconds : current.value.seconds;
    return formatMeters(distance) + ' m' + (planner.validTime.value ? ' en ' + formatElapsed(seconds) : '');
  });
  const routeCue = computed(() => {
    const distance = current.value.distance;
    if (overview.value) return session.value.rows.length + ' repeticiones de ' + formatMeters(distance) + ' m. Elige una para ver su recorrido.';
    return finishCue(distance, length.value);
  });
  function laneBreakdown(distance, meters) {
    return distance < meters ? 'Faltan ' + formatMeters(meters - distance) + '\u00a0m'
      : formatTrackDistance(distance, meters).replace(/ completas?$/, '').replace(/ m$/, '\u00a0m');
  }
  function showSplits() {
    planner.settleWorkout();
    trackEvent('view_splits');
    $('splits-title').focus({ preventScroll: true });
    $('splits-title').scrollIntoView({ block: 'start' });
  }
  let trainingOffset = 0;
  function jumpTo(id, top) {
    $(id).focus({ preventScroll: true });
    window.scrollBy({ top, behavior: scrollBehavior() });
  }
  function scrollBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  }
  async function toggleRoute() {
    planner.toggleOptimization();
    await nextTick();
    $('walk-result')?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
  }
  async function showWalk() {
    chooseRun(planner.defaultRun.value);
    await nextTick();
    showMap();
  }
  async function showFirstRun() {
    chooseRun(!km.value && session.value.rows.length > 1 ? 1 : 0);
    await nextTick();
    showMap();
  }
  function showMap() {
    planner.settleWorkout();
    trackEvent('view_map');
    trainingOffset = Math.max(0, -$('training').getBoundingClientRect().top);
    const metrics = $('metrics');
    const inset = getComputedStyle(metrics).position === 'sticky' ? metrics.offsetHeight + 8 : 8;
    const stage = $('pista').getBoundingClientRect();
    const track = $('track-map').getBoundingClientRect();
    // On short screens prioritize the track over the instructions above it.
    const offset = Math.min(track.top - inset, track.bottom - window.innerHeight + 8);
    jumpTo('pista', Math.max(stage.top - inset, offset));
  }
  function backToTraining() {
    mapAction.value = null;
    const panel = $('training').getBoundingClientRect();
    const offset = Math.min(trainingOffset, Math.max(0, panel.height - window.innerHeight));
    jumpTo('training-title', panel.top + offset);
    trainingOffset = 0;
  }
  const nextRun = computed(() => session.value.rows[selection.value]);
  const activePoint = ref('');
  const expanded = ref(false);
  const mapAction = ref(null);
  const anchorDistance = ref(0);
  let mapStops = [];
  let drag = null;

  async function applyTableCell(input, at) {
    planner.applyReference(input, at);
    await nextTick();
    $('training-title').focus({ preventScroll: true });
    $('training').scrollIntoView({ block: 'nearest' });
  }

  function drawMap() {
    if (!onTrack.value || !$('track-map')?.clientWidth) return;
    if (!km.value && !validRoute.value) {
      $('point-detail').hidden = true;
      return;
    }
    mapStops = renderTrackMap({
      plan: session.value.plan, session: session.value, selected: selected.value, calibration: state.calibration,
      view: km.value ? 'km' : 'distance', filter: km.value ? 'finishes' : 'both',
      activePoint: activePoint.value, previewDistance: progress.value, previewMax: prefs.value.kilometers, nextKilometer: nextKilometer.value,
      previewActive: playing.value || progress.value > 0, showTicks: prefs.value.showTicks,
      overview: overview.value, validTime: planner.validTime.value,
    });
  }

  function resetPlan() {
    chooseRun(1);
    planner.resetPlan();
  }

  const confirmingClear = ref(false);
  const showFavorites = ref(false);
  const listMessage = ref('');
  const savedItems = computed(() => showFavorites.value ? planner.favorites.value : planner.recent.value);
  const referencePanel = ref(null);
  const invalidTable = computed(() => !!referencePanel.value?.invalid);
  const favorited = computed(() => !invalidTable.value && planner.isFavorite(planner.currentFavorite.value));
  function selectList(favorites) {
    showFavorites.value = favorites;
    confirmingClear.value = false;
    listMessage.value = '';
    $('recent-list').scrollTop = 0;
  }
  function openRecent(favorites = false) {
    pause();
    message.value = '';
    planner.settleWorkout();
    selectList(favorites);
    $('recent-dialog').showModal();
  }

  function changeFavorite(entry = planner.currentFavorite.value, index = 0) {
    const stored = planner.toggleFavorite(entry);
    const text = !stored ? 'No se pudo actualizar Favoritos. Revisa el almacenamiento del navegador.'
      : planner.isFavorite(entry) ? 'Guardado en Favoritos.' : 'Se quitó de Favoritos.';
    if (!$('recent-dialog').open) return notify(text, stored ? 2000 : 5000);
    listMessage.value = text;
    if (stored && showFavorites.value) nextTick(() => {
      const buttons = $('recent-list').querySelectorAll('.favorite-toggle');
      (buttons[index] || buttons[index - 1] || $('close-list')).focus({ preventScroll: true });
    });
  }

  function useRecent(item) {
    $('recent-dialog').close();
    const saved = planner.recall(item.entry);
    chooseRun(planner.defaultRun.value);
    if (saved) notify(item.title + ' · ' + item.target + ' · ' + item.details, 1800);
    if (!onTrack.value) window.scrollTo(0, 0);
  }

  function removeRecent() {
    $('recent-dialog').close();
    const saved = planner.clearRecents();
    $(onTrack.value ? 'training-title' : 'history').focus({ preventScroll: true });
    if (saved) notify('Historial borrado. Conservas el cálculo actual.');
  }

  function chooseRun(number) {
    resetPlayback();
    mapAction.value = null;
    activePoint.value = '';
    selection.value = number;
  }

  function choosePoint(key, keyboard = false) {
    const stop = mapStops.find(item => item.key === key);
    if (!stop) { activePoint.value = ''; return; }
    if (!km.value) {
      const runs = stop.finishes.length ? stop.finishes : stop.starts;
      chooseRun(runs.includes(selected.value + 1) ? selected.value + 1 : runs[0]);
    } else if (stop.travel !== undefined) {
      pause();
      const points = stop.kilometers;
      const last = points.at(-1);
      // A partial finish can coincide with an earlier kilometer on the same lane.
      const current = points.indexOf(nextKilometer.value);
      const target = activePoint.value === key && current >= 0 ? points[(current + 1) % points.length]
        : !Number.isInteger(last) ? last : points[Math.max(0, current)];
      progress.value = +(target * 1000).toFixed(1);
    }
    activePoint.value = key;
    nextTick(() => {
      drawMap();
      if (keyboard) $('point-title').focus({ preventScroll: true });
    });
  }

  function toggleExpanded() {
    expanded.value = !expanded.value;
    nextTick(() => {
      $('track-map').setAttribute('viewBox', expanded.value ? '90 30 940 1280' : '0 0 1148 1393');
      drawMap();
      $('map-canvas').scrollIntoView({ block: 'nearest' });
    });
  }

  const progress = ref(0);
  const playing = ref(false);
  const nextKilometer = computed(() => {
    if (!km.value) return 0;
    const next = Math.max(1, Math.ceil(progress.value / 1000));
    return Math.min(+(prefs.value.kilometers / 1000).toFixed(4), next);
  });
  const previewMeters = computed(() => {
    if (!progress.value || !planner.validTime.value) return null;
    if (km.value) return progress.value;
    const position = calculatorPosition(session.value, progress.value);
    return position.walking ? null : position.lapDistance;
  });
  const previewTime = computed(() => {
    if (previewMeters.value === null) return '';
    const goal = planner.splits.value.at(-1);
    return formatElapsed(previewMeters.value >= goal.at ? goal.elapsed : goal.elapsed * previewMeters.value / goal.at);
  });
  const nextPass = computed(() => previewMeters.value === null ? -1
    : planner.splits.value.findIndex(part => part.at >= previewMeters.value - 1e-8));
  watch(nextPass, index => {
    const strip = $('map-times');
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    const label = strip.children[index];
    strip.scrollLeft = label ? label.offsetLeft - (strip.clientWidth - label.offsetWidth) / 2 : 0;
  }, { flush: 'post' });
  const limit = computed(() => km.value ? prefs.value.kilometers : session.value.workDistance + (session.value.walk?.distance ?? 0));
  const playLabel = computed(() => playing.value ? 'Pausar' : progress.value >= limit.value ? 'Volver a animar'
    : progress.value > 0 ? 'Continuar' : !km.value && session.value.rows.length > 1 ? 'Animar todo' : 'Animar recorrido');
  let frame;
  let lastFrame;
  function pause() {
    cancelAnimationFrame(frame);
    playing.value = false;
    lastFrame = null;
  }
  function resetPlayback() {
    pause();
    progress.value = 0;
  }
  function animate(time) {
    const elapsed = (time - (lastFrame ?? time)) / 1000;
    lastFrame = time;
    progress.value = km.value ? advancePlayback(progress.value, elapsed, limit.value, 'km')
      : advanceCalculatorPlayback(session.value, progress.value, elapsed);
    if (!km.value) selection.value = calculatorPosition(session.value, progress.value).row.index + 1;
    if (progress.value >= limit.value) pause();
    else frame = requestAnimationFrame(animate);
  }
  function togglePlayback() {
    if (playing.value) return pause();
    planner.settleWorkout();
    if (progress.value >= limit.value) progress.value = 0;
    if (progress.value === 0) trackEvent('start_simulation');
    mapAction.value = null;
    activePoint.value = '';
    if (!km.value) selection.value = calculatorPosition(session.value, progress.value).row.index + 1;
    playing.value = true;
    frame = requestAnimationFrame(animate);
    nextTick(() => $('map-canvas').scrollIntoView({ block: 'nearest' }));
  }
  function seek(value) {
    pause();
    activePoint.value = '';
    progress.value = value;
  }

  watch(progress, distance => {
    if (!onTrack.value || (distance === 0 && !km.value)) return;
    renderPreviewPosition({ plan: state.plan, session: session.value, calibration: state.calibration, distance, calculator: !km.value });
  }, { flush: 'post' });
  watch([onTrack, km, planner.inTables, length, validRoute, () => prefs.value.laps, () => prefs.value.distance, () => prefs.value.distanceCount,
    () => prefs.value.optimize, planner.walkMode, () => prefs.value.walkLimit, () => prefs.value.kilometers, anchors], () => {
    resetPlayback();
    activePoint.value = '';
    selection.value = planner.defaultRun.value;
    mapAction.value = null;
  }, { immediate: true });
  watch([session, anchors, selection, activePoint, playing, km, nextKilometer, onTrack, planner.inTables, planner.validTime, validRoute, () => prefs.value.showTicks,
    () => prefs.value.kilometers], drawMap, { flush: 'post' });
  watch(onTrack, () => {
    if (expanded.value) {
      expanded.value = false;
      $('track-map').setAttribute('viewBox', '0 0 1148 1393');
    }
  });
  watch([calculator, planner.times], () => window.scrollTo(0, 0));
  watch([state, planner.paceForm, planner.raceForm], () => { shareUrl.value = ''; });

  function startCalibration() {
    const distance = anchorDistance.value;
    if (!Number.isFinite(distance) || distance < 0 || distance >= length.value) return notify('Usa una referencia entre 0 y menos de ' + length.value + ' m.');
    if (distance !== 0 && !anchors.value[0].measured) return notify('Primero registra el punto 0 de este carril.');
    pause();
    mapAction.value = { distance };
    $('track-map').scrollIntoView({ block: 'center' });
  }

  function mapClick(event) {
    const stop = event.target.closest('[data-point]');
    if (!mapAction.value) {
      if (stop) choosePoint(stop.dataset.point);
      return;
    }
    const coordinate = new DOMPoint(event.clientX, event.clientY).matrixTransform($('track-map').getScreenCTM().inverse());
    const { lane } = state.plan;
    const nearest = nearestFraction(TRACES[lane], coordinate);
    if (nearest.distance > 70) return notify('Toca la pista cerca del carril seleccionado.');
    const { distance } = mapAction.value;
    if (distance === 0 && anchors.value.length > 1 && !window.confirm('Cambiar el punto 0 elimina las otras referencias de este carril. ¿Continuar?')) return;
    const point = { distance, fraction: nearest.fraction, measured: true };
    const candidate = distance === 0 ? [point] : [...anchors.value.filter(anchor => Math.abs(anchor.distance - distance) > 0.01), point];
    try {
      state.calibration[lane] = validateAnchors(candidate, length.value);
      save();
      notify('Referencia de ' + formatMeters(distance) + ' m guardada para el carril ' + (lane + 1) + '.');
    } catch (error) { notify(error.message); }
  }

  function resetCalibration() {
    if (!window.confirm('¿Restablecer las referencias de este carril al mapa aproximado?')) return;
    state.calibration[state.plan.lane] = defaultAnchors(state.plan.lane);
    save();
  }

  function saveMovedStart() {
    // The first saved change can add the Recientes row above the map on phones.
    const track = $('track-map');
    const top = track.getBoundingClientRect().top;
    save();
    if (top >= window.innerHeight) return;
    nextTick(() => {
      const shift = track.getBoundingClientRect().top - top;
      if (Math.abs(shift) > .5) window.scrollBy({ top: shift, behavior: 'instant' });
    });
  }

  function moveStart(station, commit = true) {
    resetPlayback();
    activePoint.value = '';
    mapAction.value = null;
    setStart(station, false);
    if (commit) saveMovedStart();
  }

  function stationAtPointer(event) {
    const matrix = $('track-map').getScreenCTM();
    if (!matrix) return null;
    const pointer = new DOMPoint(event.clientX, event.clientY);
    if (drag) {
      const travel = Math.hypot(pointer.x - drag.x, pointer.y - drag.y);
      if (travel < 3 && !drag.moved) return null;
      drag.moved = true;
      // Keep the lane anchor under control on the first few pixels of a drag.
      const weight = Math.max(0, 1 - travel / Math.max(24, Math.hypot(drag.dx, drag.dy)));
      pointer.x += weight * drag.dx;
      pointer.y += weight * drag.dy;
    }
    const coordinate = pointer.matrixTransform(matrix.inverse());
    const nearest = nearestFraction(TRACES[state.plan.lane], coordinate);
    const station = distanceAtFraction(nearest.fraction, length.value, anchors.value);
    return initialFromRunStart(drag.session, drag.index, station, anchors.value);
  }

  function startDrag(event) {
    if (mapAction.value || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    pause();
    const anchor = $('start-grip').getBoundingClientRect();
    drag = {
      session: session.value, index: handleIndex.value,
      pointerId: event.pointerId, previousStart: state.plan.start, x: event.clientX, y: event.clientY,
      dx: anchor.left + anchor.width / 2 - event.clientX, dy: anchor.top + anchor.height / 2 - event.clientY,
    };
    $('initial-start-handle').setPointerCapture(event.pointerId);
    $('initial-start-handle').classList.add('dragging');
    $('initial-start-handle').focus({ preventScroll: true });
    $('selected-guide').setAttribute('aria-live', 'off');
  }

  function moveDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const station = stationAtPointer(event);
    if (station !== null) moveStart(station, false);
  }

  function finishDrag(event, cancelled = false) {
    if (!drag || (event && drag.pointerId !== event.pointerId)) return;
    const previous = drag;
    if (!cancelled && event) moveDrag(event);
    drag = null;
    $('initial-start-handle').classList.remove('dragging');
    if ($('initial-start-handle').hasPointerCapture(previous.pointerId)) $('initial-start-handle').releasePointerCapture(previous.pointerId);
    if (cancelled) moveStart(previous.previousStart, false);
    else if (previous.moved) saveMovedStart();
    $('selected-guide').setAttribute('aria-live', 'polite');
  }

  onMounted(() => {
    const handle = $('initial-start-handle');
    const track = $('track-map');
    // Programmatic focus on a draggable SVG element can match :focus-visible even on tap.
    track.addEventListener('pointerdown', () => track.classList.add('pointer-focus'), true);
    // Some mobile browsers ignore touch-action on SVG groups and start scrolling mid-drag.
    handle.addEventListener('touchstart', event => {
      if (!mapAction.value && event.touches.length === 1 && event.cancelable) event.preventDefault();
    }, { passive: false });
    handle.addEventListener('pointerdown', startDrag);
    handle.addEventListener('pointermove', moveDrag);
    handle.addEventListener('pointerup', event => finishDrag(event));
    handle.addEventListener('pointercancel', event => finishDrag(event, true));
    handle.addEventListener('lostpointercapture', event => finishDrag(event, true));
    handle.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const station = event.key === 'Home' ? 0 : event.key === 'End' ? length.value - .1
        : session.value.rows[handleIndex.value].start + (['ArrowRight', 'ArrowUp'].includes(event.key) ? step : -step);
      moveStart(initialFromRunStart(session.value, handleIndex.value, station, anchors.value));
    });
    $('track-map').addEventListener('click', mapClick);
    $('track-map').addEventListener('keydown', event => {
      const stop = event.target.closest('[data-point]');
      if (stop && ['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        choosePoint(stop.dataset.point, true);
      }
    });
    document.addEventListener('keydown', event => {
      track.classList.remove('pointer-focus');
      if (document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') {
        finishDrag(null, true);
        mapAction.value = null;
        pause();
        if (expanded.value) toggleExpanded();
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { finishDrag(null, true); pause(); } });
    window.addEventListener('storage', event => {
      if (event.key === favoritesKey || event.key === null) planner.refreshFavorites();
    });
    window.addEventListener('hashchange', () => {
      finishDrag(null, true);
      if (planner.loadLink()) resetPlayback();
    });
    // Wrapping text above the map can shift the track under a moving finger.
    new ResizeObserver(drawMap).observe($('track-map'));
    // The sticky card can wrap when a series or a long distance is selected.
    const metrics = $('metrics');
    new ResizeObserver(() => {
      metrics.parentElement.style.setProperty('--summary-offset', metrics.offsetHeight + 8 + 'px');
    }).observe(metrics);
    document.fonts.ready.then(drawMap);
    drawMap();
  });

  return {
    ...planner, trainingView, referencePanel, invalidTable, applyTableCell, ...useValuePicker(planner), ...useTheme(), resetPlan, message, shareUrl, share, formatMeters, formatTime, formatElapsed,
    openRecent, useRecent, removeRecent, confirmingClear, savedItems, showFavorites, selectList, listMessage, changeFavorite, favorited,
    laneBreakdown, showFirstRun, backToTraining, showMap, showSplits, toggleRoute, showWalk, walkInstruction,
    overview, selection, current, nextRun, chooseRun, choosePoint, startZone, finishZone, routeTitle, routeCue,
    expanded, toggleExpanded, progress, previewTime, nextPass, playing, limit, playLabel, togglePlayback, seek, mapAction, anchorDistance,
    startCalibration, resetCalibration,
  };
}

const raceTool = defineAsyncComponent({
  loader: () => import('./race-planner.js?v=favorites'),
  loadingComponent: { template: '<p class="panel pace-tool" role="status">Cargando fórmulas…</p>' },
  errorComponent: { template: '<p class="panel pace-tool" role="alert">No se pudieron cargar las fórmulas. Recarga la página.</p>' },
});

createApp({ setup }).component('reference-tables', referenceTables).component('race-tool', raceTool).component('number-wheel', {
  template: '#number-wheel', props: ['column'], emits: ['pick'], setup: useNumberWheel,
}).component('pace-stepper', {
  template: '#pace-stepper', props: ['field', 'inputId', 'hintId', 'invalid', 'maxLength', 'adjust'],
  emits: ['edit', 'finish', 'open'],
}).component('step-buttons', {
  template: '#step-buttons', props: ['field', 'adjust'], setup: useStepButtons,
}).mount('#app');
