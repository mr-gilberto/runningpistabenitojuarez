import { DEFAULT_PLAN, LAP_LENGTHS, validatePlan, buildSession, formatMeters, formatTime, formatPace, formatTrackDistance, positionInLap, mod } from './core.js';
import { TRACES, defaultAnchors, defaultCalibration, upgradeDefaultAnchors, validateAnchors, nearestFraction, distanceAtFraction, describeTrackPoint } from './map.js';
import { renderTrackMap, renderPreviewPosition } from './map-view.js';
import { readPreferences, QUICK_DISTANCES } from './preferences.js';
import { seriesColorToken } from './map-presentation.js';
import { persistSession } from './persistence.js';

const $ = id => document.getElementById(id);
const storageKey = 'pista-bj-session-v1';
const presets = { 100: [8, 100], 200: [10, 200], 400: [6, 400], 800: [4, 800], 1000: [3, 1000] };
let plan = structuredClone(DEFAULT_PLAN);
let calibration = defaultCalibration();
let preferences = readPreferences();
let selected = 0;
let session;
let mapAction = null;
let valid = true;
let draftError = null;
let nextBlockId = 0;
let storageWarningShown = false;
let mapView = 'all';
let exploreDistance = 100;
let distanceCount = 1;
let distanceSelected = 0;
let distanceCountValid = true;
let distanceValid = true;
let markerFilter = 'finishes';
let activePoint = '';
let mapStops = [];
let previewDistance = 0;
let previewMax = 5000;
let animationFrame = null;
let lastFrame = 0;
let drag = null;

function notify(message) {
  $('message').textContent = message;
  $('message').hidden = false;
}

function readPackage(text) {
  if (text.length > 24000) throw new Error('El enlace contiene demasiados datos.');
  const data = JSON.parse(text);
  if (data.version !== 1) throw new Error('Versión de entrenamiento no compatible.');
  const parsedPlan = validatePlan(data.plan);
  let parsedCalibration = defaultCalibration();
  if (data.calibration !== undefined) {
    if (!Array.isArray(data.calibration) || data.calibration.length !== 3) throw new Error('Faltan referencias de carriles.');
    parsedCalibration = data.calibration.map((anchors, index) => upgradeDefaultAnchors(validateAnchors(anchors, LAP_LENGTHS[index]), index));
  }
  return { plan: parsedPlan, calibration: parsedCalibration, preferences: readPreferences(data.preferences, parsedPlan.blocks[0].distance) };
}

function load() {
  const shared = new URLSearchParams(location.hash.slice(1)).get('session');
  if (shared) {
    try {
      ({ plan, calibration, preferences } = readPackage(shared));
      return 'Vista compartida cargada. Puedes ajustarla antes de correr.';
    } catch {
      notify('El enlace no es válido. Se intentará recuperar la sesión guardada en este dispositivo.');
    }
  }
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      ({ plan, calibration, preferences } = readPackage(saved));
      preferences.view = 'all';
    }
  } catch {
    return 'No se pudo recuperar la sesión guardada. Puedes crear una nueva.';
  }
  return '';
}

function packageState() {
  return { version: 1, plan, calibration, preferences: readPreferences({
    ...preferences, distance: exploreDistance, distanceCount, view: mapView, markerFilter,
    showTicks: $('show-ticks').checked, kilometers: previewMax,
  }) };
}

function restorePreferences() {
  exploreDistance = preferences.distance;
  distanceCount = preferences.distanceCount;
  distanceSelected = 0;
  distanceCountValid = true;
  mapView = preferences.view;
  markerFilter = preferences.markerFilter;
  previewMax = preferences.kilometers;
  distanceValid = true;
  $('explore-distance').value = exploreDistance;
  $('distance-count').value = distanceCount;
  $('marker-filter').value = markerFilter;
  $('show-ticks').checked = preferences.showTicks;
  $('km-distance').value = previewMax;
  updateKilometerRange();
}

function updateKilometerRange() {
  $('distance-progress').max = previewMax;
  $('km-ticks').innerHTML = Array.from({ length: previewMax / 1000 + 1 }, (_, index) => '<option value="' + index * 1000 + '"></option>').join('');
}

function persist() {
  const saved = persistSession(window, storageKey, packageState());
  if (!saved) {
    if (!storageWarningShown) notify('El navegador no permite guardar esta sesión. Usa Compartir para conservar un enlace.');
  }
  storageWarningShown = !saved;
  renderWorkoutStatus();
}

function renderWorkoutStatus() {
  $('workout-status').textContent = valid ? (storageWarningShown ? 'No se pudo guardar en este navegador. Usa Compartir vista.' : 'Los cambios se guardan en este navegador.') : 'Hay un dato pendiente. El mapa conserva tu última sesión válida.';
  $('workout-status').classList.toggle('pending', !valid || storageWarningShown);
  $('review-fields').hidden = valid;
}

function addBlock(block) {
  const row = document.createElement('div');
  const labelId = 'block-label-' + ++nextBlockId;
  row.className = 'block-card';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-labelledby', labelId);
  row.innerHTML = '<div class="block-heading"><strong id="' + labelId + '"></strong><button class="remove-block" type="button">Quitar</button></div>'
    + '<div class="block-row"><div data-field><label for="count-' + labelId + '">Series</label><div class="series-stepper"><button type="button" data-block-step="-1">−</button><input id="count-' + labelId + '" form="plan-form" class="block-count" type="number" min="1" max="50" step="1" inputmode="numeric" required><button type="button" data-block-step="1">+</button></div></div>'
    + '<label>Metros por serie<input form="plan-form" class="block-distance" type="number" min="1" max="10000" step="0.1" inputmode="decimal" list="distances" required></label></div>'
    + '<div class="distance-presets block-presets" role="group" aria-label="Metros por serie">' + QUICK_DISTANCES.map(distance => '<button type="button" data-block-distance="' + distance + '">' + formatMeters(distance) + ' m</button>').join('') + '<button type="button" data-block-custom>Otra</button></div>';
  row.querySelector('.block-count').value = block.count;
  row.querySelector('.block-distance').value = block.distance;
  $('blocks').appendChild(row);
  updateBlockLabels();
}

function updateBlockLabels() {
  const rows = [...$('blocks').children];
  rows.forEach((row, index) => {
    row.querySelector('.block-heading strong').textContent = 'Grupo ' + (index + 1);
    row.querySelector('.block-count').setAttribute('aria-label', 'Series en el grupo ' + (index + 1));
    row.querySelector('.block-distance').setAttribute('aria-label', 'Metros por serie del grupo ' + (index + 1));
    row.querySelector('.remove-block').setAttribute('aria-label', 'Quitar grupo ' + (index + 1));
    row.querySelector('.remove-block').disabled = rows.length === 1;
    row.querySelectorAll('[data-block-step]').forEach(button => button.setAttribute('aria-label', (Number(button.dataset.blockStep) > 0 ? 'Agregar' : 'Quitar') + ' una serie en el grupo ' + (index + 1)));
  });
  $('add-block').disabled = rows.length >= 20;
}

function writeForm() {
  clearFormErrors();
  valid = true;
  draftError = null;
  $('map-lane-select').value = plan.lane;
  $('start').value = plan.start;
  $('direction').value = plan.direction;
  $('target-mode').value = plan.target.mode;
  $('pace').value = plan.target.pace;
  $('seconds').value = plan.target.seconds;
  $('recovery-mode').value = plan.recovery.mode;
  $('recovery-distance').value = plan.recovery.distance ?? 100;
  $('preset').value = 'custom';
  $('blocks').replaceChildren();
  plan.blocks.forEach(addBlock);
  updateFieldVisibility();
}

function updateFieldVisibility() {
  $('pace-field').hidden = $('target-mode').value !== 'pace';
  $('seconds-field').hidden = $('target-mode').value !== 'seconds';
  $('recovery-field').hidden = $('recovery-mode').value !== 'jog';
  const lane = Number($('map-lane-select').value);
  $('start').max = LAP_LENGTHS[lane] - 0.1;
  $('anchor-distance').max = LAP_LENGTHS[lane] - 0.1;
  $('recovery-help').textContent = $('recovery-mode').value === 'stay' ? 'Cada serie continúa desde la llegada anterior. Puedes descansar allí.'
    : $('recovery-mode').value === 'fixed' ? 'Todas las series empiezan en el mismo punto de salida.'
      : 'El trote mueve la salida de la siguiente serie por el mismo carril.';
}

function formPlan() {
  const value = id => $(id).value.trim() === '' ? NaN : Number($(id).value);
  return {
    lane: Number($('map-lane-select').value),
    start: value('start'), direction: value('direction'),
    blocks: [...$('blocks').children].map(row => ({
      count: row.querySelector('.block-count').valueAsNumber,
      distance: row.querySelector('.block-distance').valueAsNumber,
    })),
    target: { mode: $('target-mode').value, pace: $('pace').value.trim(), seconds: value('seconds') },
    recovery: { mode: $('recovery-mode').value, distance: value('recovery-distance') },
  };
}

function clearFormErrors() {
  document.querySelectorAll('.field-error').forEach(element => element.remove());
  document.querySelectorAll('[aria-describedby~="field-feedback"]').forEach(field => {
    field.removeAttribute('aria-invalid');
    const remaining = field.getAttribute('aria-describedby').split(' ').filter(id => id !== 'field-feedback').join(' ');
    if (remaining) field.setAttribute('aria-describedby', remaining);
    else field.removeAttribute('aria-describedby');
  });
  $('form-error').hidden = true;
}

function fieldForError(error) {
  const block = /^blocks\.(\d+)\.(count|distance)$/.exec(error?.field || '');
  if (block) {
    if (block[1] === '0' && quickSeriesAvailable() && !$('session-overview').hidden
      && (!$('workout-editor').open || $('session-overview').contains(document.activeElement))) {
      return $(block[2] === 'count' ? 'series-count' : 'series-distance');
    }
    return $('blocks').children[Number(block[1])]?.querySelector('.block-' + block[2]);
  }
  const ids = { lane: 'map-lane-select', start: 'start', direction: 'direction', 'target.mode': 'target-mode', 'target.pace': 'pace', 'target.seconds': 'seconds', 'recovery.mode': 'recovery-mode', 'recovery.distance': 'recovery-distance' };
  return $(ids[error?.field]) || $('blocks').querySelector('.block-count');
}

function showFormError(focus = false) {
  if (!draftError) return;
  clearFormErrors();
  const field = fieldForError(draftError);
  if (field) {
    const feedback = document.createElement('span');
    feedback.id = 'field-feedback';
    feedback.className = 'field-error';
    feedback.setAttribute('role', 'alert');
    feedback.textContent = draftError.message;
    (field.closest('[data-field]') || field.closest('label')).appendChild(feedback);
    const customField = field.closest('.custom-distance');
    if (customField) {
      customField.hidden = false;
      document.querySelector('[aria-controls="' + customField.id + '"]')?.setAttribute('aria-expanded', 'true');
    }
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), feedback.id].filter(Boolean).join(' '));
    if (focus) {
      for (let parent = field.parentElement; parent; parent = parent.parentElement) {
        if (parent.tagName === 'DETAILS') parent.open = true;
      }
      field.focus();
    }
  } else {
    $('form-error').textContent = draftError.message;
    $('form-error').hidden = false;
  }
}

function updateFromForm({ report = false } = {}) {
  updateFieldVisibility();
  cancelMapAction();
  pausePlayback();
  previewDistance = 0;
  activePoint = '';
  clearFormErrors();
  try {
    plan = validatePlan(formPlan());
    valid = true;
    draftError = null;
    render();
    persist();
  } catch (error) {
    valid = false;
    draftError = error;
    render();
    if (report) showFormError();
  }
}

function drawMap() {
  if (!session || (mapView === 'distance' && (!distanceValid || !distanceCountValid))) return;
  const displayed = mapView === 'distance' ? distanceSession() : session;
  mapStops = renderTrackMap({ plan: displayed.plan, session: displayed, selected: mapView === 'distance' ? distanceSelected : selected, calibration, view: mapView === 'distance' ? 'all' : mapView,
    filter: mapView === 'distance' ? 'finishes' : markerFilter, activePoint, previewDistance, previewMax,
    showTicks: $('show-ticks').checked });
}

function distanceSession() {
  return buildSession({ ...plan, blocks: [{ count: distanceCount, distance: exploreDistance }], recovery: { mode: 'stay', distance: plan.recovery.distance } });
}

function createDistanceShortcuts(id, attribute, customId, inputId) {
  const buttons = QUICK_DISTANCES.map(distance => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset[attribute] = distance;
    button.textContent = formatMeters(distance) + ' m';
    button.setAttribute('aria-pressed', 'false');
    return button;
  });
  const other = document.createElement('button');
  other.id = id + '-other';
  other.type = 'button';
  other.textContent = 'Otra';
  other.setAttribute('aria-label', 'Otra distancia');
  other.setAttribute('aria-controls', customId);
  other.setAttribute('aria-expanded', 'false');
  other.addEventListener('click', () => {
    $(customId).hidden = !$(customId).hidden;
    other.setAttribute('aria-expanded', String(!$(customId).hidden));
    if (!$(customId).hidden) $(inputId).focus();
  });
  $(id).replaceChildren(...buttons, other);
}

function renderCustomShortcut(id, distance, isValid) {
  const custom = isValid && !QUICK_DISTANCES.includes(distance);
  const button = $(id + '-other');
  button.textContent = custom ? formatMeters(distance) + ' m' : 'Otra';
  button.setAttribute('aria-label', custom ? 'Otra distancia: ' + formatMeters(distance) + ' metros' : 'Otra distancia');
  button.setAttribute('aria-pressed', String(custom));
  button.setAttribute('aria-expanded', String(!$(button.getAttribute('aria-controls')).hidden));
}

function quickSeriesAvailable() {
  return plan.blocks.length === 1 && $('blocks').children.length === 1;
}

function renderQuickSeries() {
  const available = quickSeriesAvailable();
  $('series-counter').hidden = !available;
  $('series-quick-controls').hidden = !available;
  $('mixed-series-controls').hidden = available;
  $('workout-summary').classList.toggle('visually-hidden', available);
  $('edit-session').textContent = 'Opciones';
  [...$('blocks').children].forEach(row => {
    const count = row.querySelector('.block-count').valueAsNumber;
    row.querySelector('[data-block-step="-1"]').disabled = Number.isFinite(count) && count <= 1;
    row.querySelector('[data-block-step="1"]').disabled = Number.isFinite(count) && count >= 50;
    row.querySelectorAll('[data-block-distance]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.blockDistance) === row.querySelector('.block-distance').valueAsNumber)));
  });
  if (!available) return;
  const block = $('blocks').firstElementChild;
  $('series-count').value = block.querySelector('.block-count').value;
  $('series-distance').value = block.querySelector('.block-distance').value;
  const count = $('series-count').valueAsNumber;
  const distance = $('series-distance').valueAsNumber;
  $('series-minus').disabled = Number.isFinite(count) && count <= 1;
  $('series-plus').disabled = Number.isFinite(count) && count >= 50;
  document.querySelectorAll('[data-series-distance]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.seriesDistance) === distance)));
  renderCustomShortcut('series-presets', distance, Number.isFinite(distance) && distance >= 1 && distance <= 10000);
}

function updateQuickSeries(field, value) {
  if (!quickSeriesAvailable()) return;
  const block = $('blocks').firstElementChild;
  const numeric = String(value).trim() === '' ? NaN : Number(value);
  const previousCount = plan.blocks[0].count;
  try {
    plan = validatePlan({ ...plan, blocks: [{ ...plan.blocks[0], [field]: numeric }] });
    if (field === 'count' && numeric > previousCount) selected = numeric - 1;
  } catch { /* The form keeps the incomplete draft; the map keeps the last valid value. */ }
  block.querySelector('.block-' + field).value = value;
  $('preset').value = 'custom';
  updateFromForm();
  if (!valid) persist();
}

function render() {
  session = buildSession(plan);
  selected = Math.max(0, Math.min(selected, session.rows.length - 1));
  const distanceMode = mapView === 'distance';
  distanceSelected = Math.max(0, Math.min(distanceSelected, distanceCount - 1));
  const displayed = distanceMode ? distanceSession() : session;
  const currentIndex = distanceMode ? distanceSelected : selected;
  const row = displayed.rows[currentIndex];
  $('distance-count-error').hidden = distanceCountValid;
  $('distance-count').setAttribute('aria-invalid', String(!distanceCountValid));
  const countDraft = $('distance-count').valueAsNumber;
  $('distance-minus').disabled = Number.isFinite(countDraft) && countDraft <= 1;
  $('distance-plus').disabled = Number.isFinite(countDraft) && countDraft >= 50;
  $('distance-error').hidden = distanceValid;
  $('explore-distance').setAttribute('aria-invalid', String(!distanceValid));
  $('route-group').style.display = distanceMode && (!distanceValid || !distanceCountValid) ? 'none' : '';
  $('selected-guide').hidden = distanceMode && distanceCount === 1;
  $('session-panel').hidden = mapView !== 'all' && mapView !== 'one';
  $('distance-controls').hidden = !distanceMode;
  $('point-picker-field').hidden = distanceMode && distanceCount === 1;
  $('session-overview').hidden = mapView !== 'all' && mapView !== 'one';
  $('position-caption').hidden = distanceMode;
  $('workout-controls').hidden = mapView !== 'all' && mapView !== 'one';
  $('totals').hidden = false;
  $('share').disabled = distanceMode ? !distanceValid || !distanceCountValid : !valid && (mapView === 'all' || mapView === 'one');
  renderWorkoutStatus();
  $('choose-start').disabled = false;
  $('place-anchor').disabled = false;
  $('usual-start').disabled = false;
  $('play-preview').disabled = false;
  $('distance-progress').disabled = false;
  $('point-picker').disabled = distanceMode && (!distanceValid || !distanceCountValid);
  if (distanceMode && (!distanceValid || !distanceCountValid)) $('point-detail').hidden = true;
  $('map-heading').textContent = distanceMode ? distanceCount + ' × ' + formatMeters(exploreDistance) + ' m'
    : mapView === 'all' ? session.rows.length + (session.rows.length === 1 ? ' serie en la pista' : ' series en la pista')
    : mapView === 'km' ? 'Dónde termina cada kilómetro' : 'Serie ' + (selected + 1) + ' · ' + formatMeters(row.distance) + ' m';
  $('target-badge').hidden = mapView === 'km' || distanceMode;
  $('target-badge-label').textContent = 'Tiempo objetivo · serie ' + (selected + 1);
  $('map-context').textContent = distanceMode ? 'Cada número es una serie. Tócalo para ver dónde termina. Arrastra al corredor para mover la salida.'
    : mapView === 'all' ? 'Toca un número para elegir la serie. Arrastra al corredor para mover tu salida inicial.'
    : mapView === 'km' ? 'Recorrido continuo desde tu salida, sin pausas ni regresos. Cada etiqueta indica dónde completas un kilómetro.'
      : 'Recorrido de la serie ' + (selected + 1) + '. Selecciona otra serie en la tabla o en sus referencias.';
  $('marker-filter-field').hidden = mapView === 'km' || distanceMode;
  $('map-navigation').hidden = mapView === 'km' || (distanceMode && distanceCount === 1);
  $('km-controls').hidden = mapView !== 'km';
  $('map-lane-select').value = plan.lane;
  $('lane-description').textContent = ['Interior', 'Medio', 'Exterior'][plan.lane];
  document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === mapView || (mapView === 'one' && button.dataset.view === 'all'))));
  document.querySelectorAll('[data-distance]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.distance) === exploreDistance && distanceValid)));
  const shortcuts = readPreferences({ ...preferences, distance: exploreDistance }).customDistances;
  $('recent-distances').replaceChildren(...shortcuts.map(distance => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.distance = distance;
    button.textContent = formatMeters(distance) + ' m';
    button.setAttribute('aria-pressed', String(distance === exploreDistance && distanceValid));
    return button;
  }));
  $('recent-controls').hidden = !shortcuts.length;
  renderCustomShortcut('distance-presets', exploreDistance, distanceValid);
  $('distance-laps').textContent = distanceValid ? formatTrackDistance(exploreDistance, session.length) : 'Escribe una distancia válida';
  $('distance-zone').textContent = distanceValid && distanceCountValid ? formatMeters(distanceCount * exploreDistance) + ' m en total · La serie ' + (distanceSelected + 1) + ' termina en: ' + describeTrackPoint(plan.lane, row.finish, session.length, calibration[plan.lane]) : '';
  $('workout-summary').replaceChildren(...plan.blocks.map((block, index) => {
    const text = document.createElement('span');
    text.textContent = (index ? ' + ' : '') + block.count + ' × ' + formatMeters(block.distance) + ' m';
    return text;
  }));
  renderQuickSeries();
  $('workout-laps').replaceChildren(...plan.blocks.map(block => {
    const line = document.createElement('p');
    line.textContent = (plan.blocks.length > 1 ? block.count + ' × ' + formatMeters(block.distance) + ' m · ' : 'Por serie: ') + formatTrackDistance(block.distance, session.length);
    return line;
  }));
  $('selected-time').textContent = formatTime(row.seconds);
  $('selected-pace').textContent = formatPace(row.pace);
  const fromStart = station => positionInLap(station, plan.start, session.length, plan.direction);
  $('selected-start').textContent = formatMeters(fromStart(row.start)) + ' m';
  $('selected-finish').textContent = formatMeters(fromStart(row.finish)) + ' m';
  $('guide-start-label').textContent = 'Salida · serie ' + (currentIndex + 1);
  $('guide-finish-label').textContent = 'Llegada · serie ' + (currentIndex + 1);
  $('selected-route').textContent = formatTrackDistance(row.distance, session.length);
  $('next-start').textContent = currentIndex === displayed.rows.length - 1 ? 'Fin del entrenamiento' : 'Próxima serie empieza en ' + formatMeters(fromStart(row.next)) + ' m de la vuelta';
  $('step-counter').textContent = (currentIndex + 1) + ' / ' + displayed.rows.length;
  $('previous').disabled = currentIndex === 0;
  $('next').disabled = currentIndex === displayed.rows.length - 1;
  $('total-reps').textContent = session.rows.length;
  $('total-distance').textContent = formatMeters(session.workDistance) + ' m';
  $('total-time').textContent = formatTime(session.targetSeconds);
  $('map-lane').textContent = 'Carril ' + (plan.lane + 1) + ' · ' + session.length + ' m';
  $('map-direction').textContent = plan.direction === 1 ? 'Antihorario' : 'Horario';
  $('session-description').textContent = plan.recovery.mode === 'stay' ? 'Descanso en cada llegada.'
    : plan.recovery.mode === 'fixed' ? 'Cada serie vuelve a la misma salida.'
      : formatMeters(plan.recovery.distance) + ' m de trote entre series · ' + formatMeters(session.recoveryDistance) + ' m en total.';
  $('session-details-title').textContent = session.rows.length === 1 ? 'Detalle de la serie' : 'Detalle de las ' + session.rows.length + ' series';
  $('session-rows').innerHTML = session.rows.map(item => '<tr class="' + (item.index === selected ? 'selected' : '') + '"><td><button type="button" style="--series-color:' + seriesColorToken(item.index + 1) + '" data-select="' + item.index
    + '" aria-label="Ver serie ' + (item.index + 1) + '"' + (item.index === selected ? ' aria-current="step"' : '') + '>' + (item.index + 1) + '</button></td>'
    + '<td>' + formatMeters(item.distance) + ' m</td><td>' + formatMeters(fromStart(item.start)) + ' m</td><td>' + formatMeters(fromStart(item.finish))
    + ' m</td><td>' + formatTime(item.seconds) + '</td><td>' + formatTrackDistance(item.distance, session.length) + '</td></tr>').join('');
  drawMap();
}

function cancelMapAction() {
  mapAction = null;
  $('map-action').hidden = true;
  document.querySelector('.map-wrapper').classList.remove('choosing');
  $('choose-start').setAttribute('aria-pressed', 'false');
}

function beginMapAction(action, message) {
  pausePlayback();
  mapAction = action;
  $('map-action').hidden = false;
  $('map-action-text').textContent = message;
  document.querySelector('.map-wrapper').classList.add('choosing');
  $('choose-start').setAttribute('aria-pressed', String(action.type === 'start'));
  $('track-map').scrollIntoView({ block: 'center', behavior: 'auto' });
}

function clickMap(event) {
  if (!mapAction) return;
  const transform = $('track-map').getScreenCTM();
  if (!transform) return;
  const rawPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
  const nearest = nearestFraction(TRACES[plan.lane], rawPoint);
  if (nearest.distance > 70) { notify('Toca un punto sobre la pista, cerca del carril seleccionado.'); return; }
  if (mapAction.type === 'start') {
    const station = distanceAtFraction(nearest.fraction, session.length, calibration[plan.lane]);
    // Rounding must not turn a valid point just before zero into a full lap.
    setInitialStart(mod(Math.round(station * 10) / 10, session.length));
    cancelMapAction();
    notify('Salida elegida en el mapa. Su ubicación es aproximada entre referencias medidas.');
    return;
  }
  const distance = mapAction.distance;
  const current = calibration[plan.lane];
  if (distance === 0 && current.length > 1 && !window.confirm('Cambiar el punto 0 elimina las otras referencias de este carril. ¿Continuar?')) return;
  const candidate = distance === 0 ? [{ distance: 0, fraction: nearest.fraction, measured: true }]
    : [...current.filter(anchor => Math.abs(anchor.distance - distance) > 0.01), { distance, fraction: nearest.fraction, measured: true }];
  try {
    calibration[plan.lane] = validateAnchors(candidate, session.length);
    cancelMapAction();
    persist();
    render();
    notify('Referencia de ' + formatMeters(distance) + ' m guardada para el carril ' + (plan.lane + 1) + '.');
  } catch (error) { notify(error.message); }
}

function pausePlayback(message) {
  const wasPlaying = animationFrame !== null;
  if (wasPlaying) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  lastFrame = 0;
  $('play-preview').textContent = previewDistance >= previewMax ? 'Volver a animar' : 'Animar recorrido';
  $('play-preview').setAttribute('aria-pressed', 'false');
  $('selected-guide').setAttribute('aria-live', drag ? 'off' : 'polite');
  if (message || wasPlaying) $('play-status').textContent = message || 'Pausado · explora cualquier distancia con el deslizador.';
}

function updatePreview() {
  renderPreviewPosition({ plan, session, calibration, distance: previewDistance });
}

function animatePreview(timestamp) {
  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min((timestamp - lastFrame) / 1000, .25);
  lastFrame = timestamp;
  previewDistance = Math.min(previewMax, previewDistance + elapsed * 200);
  updatePreview();
  if (previewDistance >= previewMax) {
    pausePlayback('Recorrido completo. Explora los puntos de cada kilómetro o vuelve a reproducir.');
    return;
  }
  animationFrame = requestAnimationFrame(animatePreview);
}

function setView(view) {
  pausePlayback();
  cancelMapAction();
  activePoint = '';
  preferences = readPreferences({ ...preferences, distance: exploreDistance });
  mapView = view;
  render();
  persist();
}

function setInitialStart(station, save = true) {
  plan.start = Number(mod(Math.round(station * 10) / 10, session.length).toFixed(1));
  $('start').value = plan.start;
  pausePlayback();
  previewDistance = 0;
  activePoint = '';
  if (draftError?.field === 'start') updateFromForm();
  else render();
  if (save) persist();
}

function stationAtPointer(event) {
  const matrix = $('track-map').getScreenCTM();
  if (!matrix) return null;
  const coordinate = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  const nearest = nearestFraction(TRACES[plan.lane], coordinate);
  return distanceAtFraction(nearest.fraction, session.length, calibration[plan.lane]);
}

function startDrag(event) {
  if (mapAction || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  pausePlayback();
  drag = { pointerId: event.pointerId, previousStart: plan.start };
  $('initial-start-handle').setPointerCapture(event.pointerId);
  $('initial-start-handle').classList.add('dragging');
  $('initial-start-handle').focus({ preventScroll: true });
  $('selected-guide').setAttribute('aria-live', 'off');
}

function moveDrag(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  event.preventDefault();
  const station = stationAtPointer(event);
  if (station !== null) setInitialStart(station, false);
}

function finishDrag(event, cancelled = false) {
  if (!drag || (event && drag.pointerId !== event.pointerId)) return;
  const previous = drag;
  if (!cancelled && event) moveDrag(event);
  drag = null;
  $('initial-start-handle').classList.remove('dragging');
  if ($('initial-start-handle').hasPointerCapture(previous.pointerId)) $('initial-start-handle').releasePointerCapture(previous.pointerId);
  if (cancelled) setInitialStart(previous.previousStart, false);
  else persist();
  $('selected-guide').setAttribute('aria-live', 'polite');
}

function choosePoint(key, keyboard = false) {
  const stop = mapStops.find(item => item.key === key);
  if (!stop) { activePoint = ''; drawMap(); return; }
  activePoint = key;
  const series = stop.finishes.length ? stop.finishes : stop.starts;
  if (mapView === 'distance') {
    if (series.length && !series.includes(distanceSelected + 1)) distanceSelected = series[0] - 1;
  } else if (series.length && !series.includes(selected + 1)) selected = series[0] - 1;
  if (stop.travel !== undefined) {
    pausePlayback();
    previewDistance = stop.travel;
  }
  render();
  if (keyboard) $('point-title').focus({ preventScroll: true });
}

const loadedMessage = load();
createDistanceShortcuts('distance-presets', 'distance', 'custom-distance', 'explore-distance');
createDistanceShortcuts('series-presets', 'seriesDistance', 'series-custom-distance', 'series-distance');
restorePreferences();
writeForm();
render();
if (loadedMessage) notify(loadedMessage);

$('plan-form').addEventListener('submit', event => {
  event.preventDefault();
  updateFromForm({ report: true });
  if (!valid) { showFormError(true); return; }
  setView('all');
  $('workout-editor').open = false;
  $('track-map').focus({ preventScroll: true });
  $('track-map').scrollIntoView({ block: 'start', behavior: 'auto' });
});
$('plan-form').addEventListener('focusout', event => {
  // Keep a pointer action stable: inserting an error before mouseup can move
  // the button away from the pointer and swallow the user's click.
  const activatingControl = event.relatedTarget?.closest('button, summary, select, a, [role="button"]');
  if (draftError && !activatingControl) showFormError();
});
$('review-fields').addEventListener('click', () => showFormError(true));
$('series-count').addEventListener('input', () => updateQuickSeries('count', $('series-count').value));
$('series-distance').addEventListener('input', () => updateQuickSeries('distance', $('series-distance').value));
for (const [id, change] of [['series-minus', -1], ['series-plus', 1]]) {
  $(id).addEventListener('click', () => {
    const value = $('series-count').valueAsNumber;
    const count = Number.isFinite(value) ? Math.max(1, Math.min(50, Math.trunc(value) + change)) : 1;
    updateQuickSeries('count', count);
  });
}
$('series-presets').addEventListener('click', event => {
  const button = event.target.closest('[data-series-distance]');
  if (!button) return;
  $('series-custom-distance').hidden = true;
  updateQuickSeries('distance', button.dataset.seriesDistance);
});
$('session-overview').addEventListener('focusout', event => {
  const activatingControl = event.relatedTarget?.closest('button, summary, select, a, [role="button"]');
  if (draftError && !activatingControl) showFormError();
});
$('edit-session').addEventListener('click', () => {
  if (draftError) { showFormError(true); return; }
  $('workout-editor').open = true;
  $('workout-editor').scrollIntoView({ block: 'start', behavior: 'auto' });
  $('recovery-mode').focus({ preventScroll: true });
});
$('plan-form').addEventListener('input', event => {
  if (event.target.id !== 'preset') {
    if (event.target.classList.contains('block-count') || event.target.classList.contains('block-distance')) $('preset').value = 'custom';
    updateFromForm();
  }
});
$('blocks').addEventListener('input', () => {
  $('preset').value = 'custom';
  updateFromForm();
});
$('preset').addEventListener('change', () => {
  if ($('preset').value === 'custom') return;
  const blocks = $('preset').value === 'ladder' ? [100, 200, 300, 400, 300, 200, 100].map(distance => ({ count: 1, distance }))
    : [{ count: presets[$('preset').value][0], distance: presets[$('preset').value][1] }];
  $('blocks').replaceChildren();
  blocks.forEach(addBlock);
  selected = 0;
  updateFromForm();
});
$('add-block').addEventListener('click', () => {
  if ($('blocks').children.length >= 20) return;
  addBlock({ count: 1, distance: 200 });
  $('preset').value = 'custom';
  updateFromForm();
  $('blocks').lastElementChild.querySelector('.block-count').focus();
});
$('blocks').addEventListener('click', event => {
  const step = event.target.closest('[data-block-step]');
  const distance = event.target.closest('[data-block-distance]');
  const custom = event.target.closest('[data-block-custom]');
  const card = event.target.closest('.block-card');
  if (step || distance || custom) {
    if (custom) { card.querySelector('.block-distance').focus(); return; }
    if (step) {
      const input = card.querySelector('.block-count');
      input.value = Number.isFinite(input.valueAsNumber) ? Math.max(1, Math.min(50, Math.trunc(input.valueAsNumber) + Number(step.dataset.blockStep))) : 1;
    } else card.querySelector('.block-distance').value = distance.dataset.blockDistance;
    $('preset').value = 'custom';
    updateFromForm();
    return;
  }
  if (!event.target.closest('.remove-block') || $('blocks').children.length <= 1) return;
  const row = event.target.closest('.block-card');
  const index = [...$('blocks').children].indexOf(row);
  row.remove();
  updateBlockLabels();
  $('preset').value = 'custom';
  updateFromForm();
  if (quickSeriesAvailable()) $('series-count').focus();
  else $('blocks').children[Math.min(index, $('blocks').children.length - 1)].querySelector('.block-count').focus();
});
$('previous').addEventListener('click', () => {
  if (mapView === 'distance') distanceSelected = Math.max(0, distanceSelected - 1);
  else { selected = Math.max(0, selected - 1); mapView = 'all'; }
  activePoint = ''; render();
});
$('next').addEventListener('click', () => {
  if (mapView === 'distance') distanceSelected = Math.min(distanceCount - 1, distanceSelected + 1);
  else { selected = Math.min(session.rows.length - 1, selected + 1); mapView = 'all'; }
  activePoint = ''; render();
});
$('session-rows').addEventListener('click', event => {
  const button = event.target.closest('[data-select]');
  if (button) {
    selected = Number(button.dataset.select); mapView = 'all'; activePoint = ''; pausePlayback(); render();
    $('track-map').focus({ preventScroll: true });
    $('track-map').scrollIntoView({ block: 'start', behavior: 'auto' });
  }
});
$('choose-start').addEventListener('click', () => beginMapAction({ type: 'start' }, 'Toca la pista para elegir tu salida aproximada.'));
$('place-anchor').addEventListener('click', () => {
  const distance = $('anchor-distance').valueAsNumber;
  if (!Number.isFinite(distance) || distance < 0 || distance >= session.length) { notify('Usa una referencia entre 0 y menos de ' + session.length + ' m.'); return; }
  if (distance !== 0 && !calibration[plan.lane][0].measured) { notify('Primero registra el punto 0 de este carril.'); return; }
  beginMapAction({ type: 'anchor', distance }, 'Toca la ubicación física de la referencia de ' + formatMeters(distance) + ' m.');
});
$('reset-anchors').addEventListener('click', () => {
  if (!window.confirm('¿Restablecer las referencias de este carril al mapa aproximado?')) return;
  calibration[plan.lane] = defaultAnchors(plan.lane);
  cancelMapAction();
  persist();
  render();
});
$('cancel-map-action').addEventListener('click', cancelMapAction);
$('track-map').addEventListener('click', event => {
  const stop = event.target.closest('[data-point]');
  if (stop && !mapAction) choosePoint(stop.dataset.point);
  else clickMap(event);
});
['stop-labels', 'stop-markers'].forEach(id => $(id).addEventListener('keydown', event => {
  const stop = event.target.closest('[data-point]');
  if (stop && ['Enter', ' '].includes(event.key)) { event.preventDefault(); choosePoint(stop.dataset.point, true); }
}));
document.addEventListener('keydown', event => { if (event.key === 'Escape') { finishDrag(null, true); cancelMapAction(); pausePlayback(); } });
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
function chooseDistanceCount(value) {
  const count = String(value).trim() === '' ? NaN : Number(value);
  distanceCountValid = Number.isInteger(count) && count >= 1 && count <= 50;
  if (distanceCountValid) {
    if (count > distanceCount) distanceSelected = count - 1;
    distanceCount = count;
  }
  activePoint = '';
  render();
  if (distanceCountValid) persist();
}
$('distance-count').addEventListener('input', () => chooseDistanceCount($('distance-count').value));
for (const [id, change] of [['distance-minus', -1], ['distance-plus', 1]]) {
  $(id).addEventListener('click', () => {
    const value = $('distance-count').valueAsNumber;
    const count = Number.isFinite(value) ? Math.max(1, Math.min(50, Math.trunc(value) + change)) : 1;
    $('distance-count').value = count;
    chooseDistanceCount(count);
  });
}
function chooseDistance(value, remember = true) {
  const distance = Number(value);
  if (remember && distanceValid) preferences = readPreferences({ ...preferences, distance: exploreDistance });
  distanceValid = String(value).trim() !== '' && Number.isFinite(distance) && distance >= 1 && distance <= 10000;
  $('distance-error').hidden = distanceValid;
  $('distance-error').textContent = distanceValid ? '' : 'Escribe una distancia entre 1 y 10,000 metros.';
  if (distanceValid) {
    exploreDistance = distance;
    if (remember) preferences = readPreferences({ ...preferences, distance });
  }
  activePoint = '';
  render();
  if (distanceValid) persist();
}
$('distance-controls').addEventListener('click', event => {
  const button = event.target.closest('[data-distance]');
  if (!button) return;
  $('explore-distance').value = button.dataset.distance;
  $('custom-distance').hidden = true;
  chooseDistance(button.dataset.distance);
});
$('explore-distance').addEventListener('input', () => chooseDistance($('explore-distance').value, false));
$('explore-distance').addEventListener('change', () => chooseDistance($('explore-distance').value));
$('marker-filter').addEventListener('change', () => { markerFilter = $('marker-filter').value; activePoint = ''; render(); persist(); });
$('show-ticks').addEventListener('change', () => { drawMap(); persist(); });
$('point-picker').addEventListener('change', () => choosePoint($('point-picker').value));
$('point-series').addEventListener('change', () => {
  if ($('point-series').value === '') return;
  if (mapView === 'distance') {
    distanceSelected = Number($('point-series').value);
    render();
    return;
  }
  selected = Number($('point-series').value);
  setView('all');
});
$('map-lane-select').addEventListener('change', () => {
  const lane = Number($('map-lane-select').value);
  plan = validatePlan({ ...plan, lane, start: mod(plan.start, LAP_LENGTHS[lane]) });
  if (draftError?.field !== 'start') $('start').value = plan.start;
  updateFromForm();
  if (!valid) persist();
});
$('usual-start').addEventListener('click', () => {
  setInitialStart(distanceAtFraction(defaultAnchors(plan.lane)[0].fraction, session.length, calibration[plan.lane]));
});
$('expand-map').addEventListener('click', () => {
  const expanded = document.querySelector('.workspace').classList.toggle('map-expanded');
  document.body.classList.toggle('map-focus', expanded);
  $('expand-map').setAttribute('aria-pressed', String(expanded));
  const label = expanded ? 'Reducir mapa' : 'Ampliar mapa';
  $('expand-map').querySelector('span').textContent = label;
  $('expand-map').setAttribute('aria-label', label);
  $('expand-map').title = label;
  $('track-map').setAttribute('viewBox', expanded ? '90 30 940 1280' : '0 0 1148 1393');
  requestAnimationFrame(drawMap);
});
$('initial-start-handle').addEventListener('pointerdown', startDrag);
$('initial-start-handle').addEventListener('pointermove', moveDrag);
$('initial-start-handle').addEventListener('pointerup', event => finishDrag(event));
$('initial-start-handle').addEventListener('pointercancel', event => finishDrag(event, true));
$('initial-start-handle').addEventListener('lostpointercapture', event => finishDrag(event, true));
$('initial-start-handle').addEventListener('keydown', event => {
  if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const step = event.shiftKey ? 10 : 1;
  const station = event.key === 'Home' ? 0 : event.key === 'End' ? session.length - .1
    : plan.start + (['ArrowRight', 'ArrowUp'].includes(event.key) ? step : -step);
  setInitialStart(station);
});
$('play-preview').addEventListener('click', () => {
  if (mapView !== 'km') return;
  if (animationFrame !== null) { pausePlayback(); return; }
  if (previewDistance >= previewMax) previewDistance = 0;
  activePoint = '';
  drawMap();
  $('play-preview').textContent = 'Pausar animación';
  $('play-preview').setAttribute('aria-pressed', 'true');
  $('selected-guide').setAttribute('aria-live', 'off');
  $('play-status').textContent = 'Simulación acelerada · 1 km cada 5 segundos. No representa tu posición real.';
  animationFrame = requestAnimationFrame(animatePreview);
});
$('km-distance').addEventListener('change', () => {
  pausePlayback();
  previewMax = Number($('km-distance').value);
  previewDistance = Math.min(previewDistance, previewMax);
  updateKilometerRange();
  activePoint = '';
  render(); persist();
});
$('distance-progress').addEventListener('input', () => {
  pausePlayback();
  activePoint = '';
  $('point-detail').hidden = true;
  $('point-picker').value = '';
  $('stop-labels').querySelectorAll('.active').forEach(element => element.classList.remove('active'));
  previewDistance = Number($('distance-progress').value);
  updatePreview();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { finishDrag(null, true); pausePlayback(); } });
$('share').addEventListener('click', async () => {
  if ($('share').disabled) return;
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ session: JSON.stringify(packageState()) }).toString();
  try {
    await navigator.clipboard.writeText(url.href);
    notify('Enlace copiado. Incluye la vista, la distancia, el entrenamiento y las referencias.');
    $('share-fallback').hidden = true;
  } catch {
    $('share-fallback').hidden = false;
    $('share-url').value = url.href;
    $('share-url').focus();
    $('share-url').select();
    notify('Copia el enlace para compartir esta vista.');
  }
});
window.addEventListener('hashchange', () => {
  const shared = new URLSearchParams(location.hash.slice(1)).get('session');
  if (!shared) return;
  try {
    pausePlayback();
    finishDrag(null, true);
    activePoint = '';
    previewDistance = 0;
    ({ plan, calibration, preferences } = readPackage(shared));
    restorePreferences();
    selected = 0;
    valid = true;
    $('form-error').hidden = true;
    cancelMapAction();
    writeForm();
    render();
    notify('Vista compartida cargada.');
  } catch { notify('El enlace no es válido. Se conserva tu sesión actual.'); }
});
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(drawMap).observe($('track-map'));
