import { DEFAULT_PLAN, LAP_LENGTHS, validatePlan, buildSession, formatMeters, formatTime, formatPace, mod } from './core.js';
import { MAP_WIDTH, MAP_HEIGHT, TRACES, defaultAnchors, defaultCalibration, validateAnchors, pointAtDistance, nearestFraction, distanceAtFraction, routePath } from './map.js';

const $ = id => document.getElementById(id);
const storageKey = 'pista-bj-session-v1';
const presets = { 100: [8, 100], 200: [10, 200], 400: [6, 400], 800: [4, 800], 1000: [3, 1000] };
let plan = structuredClone(DEFAULT_PLAN);
let calibration = defaultCalibration();
let selected = 0;
let session;
let mapAction = null;
let valid = true;
let storageWarningShown = false;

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
    parsedCalibration = data.calibration.map((anchors, index) => validateAnchors(anchors, LAP_LENGTHS[index]));
  }
  return { plan: parsedPlan, calibration: parsedCalibration };
}

function load() {
  const shared = new URLSearchParams(location.hash.slice(1)).get('session');
  if (shared) {
    try {
      ({ plan, calibration } = readPackage(shared));
      return 'Entrenamiento del enlace cargado. Puedes ajustarlo antes de correr.';
    } catch {
      notify('El enlace no es válido. Se intentará recuperar la sesión guardada en este dispositivo.');
    }
  }
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) ({ plan, calibration } = readPackage(saved));
  } catch {
    return 'No se pudo recuperar la sesión guardada. Puedes crear una nueva.';
  }
  return '';
}

function packageState() {
  return { version: 1, plan, calibration };
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(packageState()));
  } catch {
    if (!storageWarningShown) notify('El navegador no permite guardar esta sesión. Usa Compartir para conservar un enlace.');
    storageWarningShown = true;
  }
  // A loaded share link is a snapshot. Remove it after editing so reload restores
  // the current local draft instead of silently restoring the old shared plan.
  if (new URLSearchParams(location.hash.slice(1)).has('session')) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* Storage still preserves the draft. */ }
  }
}

function addBlock(block) {
  const row = document.createElement('div');
  row.className = 'block-row';
  row.innerHTML = '<input class="block-count" type="number" min="1" max="50" step="1" aria-label="Repeticiones del bloque">'
    + '<span aria-hidden="true">×</span><input class="block-distance" type="number" min="1" max="10000" step="1" list="distances" aria-label="Distancia del bloque en metros">'
    + '<span>m</span><button class="remove-block" type="button" aria-label="Eliminar bloque">×</button>';
  row.querySelector('.block-count').value = block.count;
  row.querySelector('.block-distance').value = block.distance;
  $('blocks').appendChild(row);
  updateBlockLabels();
}

function updateBlockLabels() {
  const rows = [...$('blocks').children];
  rows.forEach((row, index) => {
    row.querySelector('.block-count').setAttribute('aria-label', 'Repeticiones del bloque ' + (index + 1));
    row.querySelector('.block-distance').setAttribute('aria-label', 'Distancia del bloque ' + (index + 1) + ' en metros');
    row.querySelector('.remove-block').disabled = rows.length === 1;
  });
  $('add-block').disabled = rows.length >= 20;
}

function writeForm() {
  $('plan-form').querySelector('input[name="lane"][value="' + plan.lane + '"]').checked = true;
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
  const lane = Number($('plan-form').querySelector('input[name="lane"]:checked').value);
  $('start').max = LAP_LENGTHS[lane] - 0.1;
  $('anchor-distance').max = LAP_LENGTHS[lane] - 0.1;
}

function formPlan() {
  const value = id => $(id).value.trim() === '' ? NaN : Number($(id).value);
  return {
    lane: Number($('plan-form').querySelector('input[name="lane"]:checked').value),
    start: value('start'), direction: value('direction'),
    blocks: [...$('blocks').children].map(row => ({
      count: row.querySelector('.block-count').valueAsNumber,
      distance: row.querySelector('.block-distance').valueAsNumber,
    })),
    target: { mode: $('target-mode').value, pace: $('pace').value.trim(), seconds: value('seconds') },
    recovery: { mode: $('recovery-mode').value, distance: value('recovery-distance') },
  };
}

function updateFromForm() {
  updateFieldVisibility();
  cancelMapAction();
  try {
    plan = validatePlan(formPlan());
    valid = true;
    $('form-error').hidden = true;
    render();
    persist();
  } catch (error) {
    valid = false;
    $('form-error').textContent = error.message;
    $('form-error').hidden = false;
    $('route-group').style.display = 'none';
    $('selected-guide').hidden = true;
    $('session-panel').hidden = true;
    $('totals').hidden = true;
    $('previous').disabled = true;
    $('next').disabled = true;
    $('share').disabled = true;
    $('choose-start').disabled = true;
    $('place-anchor').disabled = true;
    $('map-heading').textContent = 'Revisa los datos del plan';
    $('selected-time').textContent = '—';
    $('selected-pace').textContent = '';
    $('step-counter').textContent = '—';
  }
}

function point(station) {
  return pointAtDistance(plan.lane, station, session.length, calibration[plan.lane]);
}

function setAttributes(element, attributes) {
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
}

function drawMap() {
  if (!valid || !session) return;
  const row = session.rows[selected];
  const anchors = calibration[plan.lane];
  const tracePath = (start, distance) => routePath(plan.lane, start, distance, plan.direction, session.length, anchors);
  const scale = Math.max(0.1, Math.min($('track-map').clientWidth / MAP_WIDTH, $('track-map').clientHeight / MAP_HEIGHT));
  const marker = 17 / scale;
  const outlinePath = trace => trace.points.map((item, i) => (i ? 'L' : 'M') + item.x.toFixed(2) + ',' + item.y.toFixed(2)).join(' ');
  $('track-infield').setAttribute('d', outlinePath(TRACES[0]) + 'Z');
  $('track-surface').setAttribute('d', outlinePath(TRACES[1]));
  $('lane-lines').innerHTML = TRACES.map((trace, index) => '<path class="lane-line' + (index === plan.lane ? ' active' : '')
    + '" d="' + trace.points.map((item, i) => (i ? 'L' : 'M') + item.x.toFixed(2) + ',' + item.y.toFixed(2)).join(' ') + '"/>').join('');
  $('full-work').setAttribute('d', row.distance >= session.length ? tracePath(0, session.length) : '');
  $('work-path').setAttribute('d', tracePath(row.start, row.distance >= session.length && row.remainder === 0 ? session.length : row.remainder));
  const showJog = plan.recovery.mode === 'jog' && plan.recovery.distance > 0 && selected < session.rows.length - 1;
  $('full-jog').setAttribute('d', showJog && plan.recovery.distance >= session.length ? tracePath(0, session.length) : '');
  $('jog-path').setAttribute('d', showJog ? tracePath(row.finish, mod(plan.recovery.distance, session.length)) : '');
  $('jog-legend').hidden = !showJog;
  // Duplicate destinations share one visual dot, rather than overprinting labels.
  const otherStations = [...new Set(session.rows.filter(item => item.index !== selected && Math.abs(item.finish - row.finish) > 0.01).map(item => item.finish.toFixed(3)))];
  $('other-finishes').innerHTML = otherStations.map(station => {
    const item = point(Number(station));
    return '<circle class="other-finish" cx="' + item.x + '" cy="' + item.y + '" r="' + 4 / scale + '"/>';
  }).join('');
  $('physical-marks').innerHTML = anchors.filter(anchor => anchor.measured && anchor.distance !== 0).map(anchor => {
    const item = point(anchor.distance);
    return '<circle class="physical-mark" cx="' + item.x + '" cy="' + item.y + '" r="' + 4 / scale + '"/>'
      + '<text class="physical-label" x="' + (item.x + 8 / scale) + '" y="' + (item.y - 9 / scale)
      + '" font-size="' + 11 / scale + '">' + formatMeters(anchor.distance) + ' m</text>';
  }).join('');
  const zero = point(0);
  const start = point(row.start);
  const finish = point(row.finish);
  $('zero-mark').innerHTML = '<text class="zero-label" x="' + zero.x + '" y="' + (zero.y + 34 / scale) + '" text-anchor="middle" font-size="' + 11 / scale + '">0'
    + (anchors[0].measured ? ' · base' : ' · provisional') + '</text>';
  setAttributes($('start-marker'), { x: start.x - marker * 1.35, y: start.y - marker * 1.35, width: marker * 2.7, height: marker * 2.7, rx: 3 / scale });
  setAttributes($('finish-marker'), { cx: finish.x, cy: finish.y, r: marker });
  setAttributes($('finish-number'), { x: finish.x, y: finish.y, 'font-size': 13 / scale });
  $('finish-number').textContent = selected + 1;
  $('map-title').textContent = 'Serie ' + (selected + 1) + '. Salida en ' + formatMeters(row.start) + ' metros. Llegada en ' + formatMeters(row.finish) + ' metros. Mapa orientativo.';
  const measured = anchors.filter(anchor => anchor.measured).length;
  const exactAnchor = anchors.some(anchor => anchor.measured && Math.abs(anchor.distance - row.finish) < 0.01);
  $('calibration-status').textContent = !measured
    ? 'Esquema orientativo. Registra referencias físicas para ajustar las ubicaciones.'
    : measured + ' referencia' + (measured === 1 ? '' : 's') + ' física' + (measured === 1 ? '' : 's') + ' en este carril. '
      + (exactAnchor ? 'Esta llegada coincide con una referencia registrada.' : 'Esta llegada se interpola en el esquema; valida su posición con el metro.');
  $('anchor-list').innerHTML = anchors.filter(anchor => anchor.measured).map(anchor => '<span>' + formatMeters(anchor.distance) + ' m</span>').join('');
}

function render() {
  session = buildSession(plan);
  selected = Math.max(0, Math.min(selected, session.rows.length - 1));
  const row = session.rows[selected];
  $('route-group').style.display = '';
  $('selected-guide').hidden = false;
  $('session-panel').hidden = false;
  $('totals').hidden = false;
  $('share').disabled = false;
  $('choose-start').disabled = false;
  $('place-anchor').disabled = false;
  $('map-heading').textContent = formatMeters(row.distance) + ' m · Serie ' + (selected + 1) + ' de ' + session.rows.length;
  $('selected-time').textContent = formatTime(row.seconds);
  $('selected-pace').textContent = formatPace(row.pace);
  $('selected-start').textContent = formatMeters(row.start) + ' m';
  $('selected-finish').textContent = formatMeters(row.finish) + ' m';
  $('selected-route').textContent = row.laps + (row.laps === 1 ? ' vuelta + ' : ' vueltas + ') + formatMeters(row.remainder) + ' m';
  $('next-start').textContent = selected === session.rows.length - 1 ? 'Fin del entrenamiento' : 'Siguiente salida: ' + formatMeters(row.next) + ' m';
  $('step-counter').textContent = (selected + 1) + ' / ' + session.rows.length;
  $('previous').disabled = selected === 0;
  $('next').disabled = selected === session.rows.length - 1;
  $('total-reps').textContent = session.rows.length;
  $('total-distance').textContent = formatMeters(session.workDistance) + ' m';
  $('total-time').textContent = formatTime(session.targetSeconds);
  $('map-lane').textContent = 'CARRIL ' + (plan.lane + 1) + ' · ' + session.length + ' m';
  $('map-direction').textContent = plan.direction === 1 ? 'Antihorario' : 'Horario';
  $('session-description').textContent = plan.recovery.mode === 'stay' ? 'Descanso en cada llegada.'
    : plan.recovery.mode === 'fixed' ? 'Cada serie vuelve a la misma salida.'
      : formatMeters(plan.recovery.distance) + ' m de trote entre series · ' + formatMeters(session.recoveryDistance) + ' m en total.';
  $('session-rows').innerHTML = session.rows.map(item => '<tr class="' + (item.index === selected ? 'selected' : '') + '"><td><button type="button" data-select="' + item.index
    + '" aria-label="Ver serie ' + (item.index + 1) + '"' + (item.index === selected ? ' aria-current="step"' : '') + '>' + (item.index + 1) + '</button></td>'
    + '<td>' + formatMeters(item.distance) + ' m</td><td>' + formatMeters(item.start) + ' m</td><td>' + formatMeters(item.finish)
    + ' m</td><td>' + formatTime(item.seconds) + '</td><td>' + item.laps + ' + ' + formatMeters(item.remainder) + ' m</td></tr>').join('');
  drawMap();
}

function cancelMapAction() {
  mapAction = null;
  $('map-action').hidden = true;
  document.querySelector('.map-wrapper').classList.remove('choosing');
  $('choose-start').setAttribute('aria-pressed', 'false');
}

function beginMapAction(action, message) {
  if (!valid) return;
  mapAction = action;
  $('map-action').hidden = false;
  $('map-action-text').textContent = message;
  document.querySelector('.map-wrapper').classList.add('choosing');
  $('choose-start').setAttribute('aria-pressed', String(action.type === 'start'));
  $('track-map').scrollIntoView({ block: 'center', behavior: 'auto' });
}

function clickMap(event) {
  if (!mapAction || !valid) return;
  const transform = $('track-map').getScreenCTM();
  if (!transform) return;
  const rawPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
  const nearest = nearestFraction(TRACES[plan.lane], rawPoint);
  if (nearest.distance > 70) { notify('Toca un punto sobre la pista, cerca del carril seleccionado.'); return; }
  if (mapAction.type === 'start') {
    const station = distanceAtFraction(nearest.fraction, session.length, calibration[plan.lane]);
    // Rounding must not turn a valid point just before zero into a full lap.
    $('start').value = mod(Math.round(station * 10) / 10, session.length);
    updateFromForm();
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

const loadedMessage = load();
writeForm();
render();
if (loadedMessage) notify(loadedMessage);

$('plan-form').addEventListener('submit', event => event.preventDefault());
$('plan-form').addEventListener('input', event => {
  if (event.target.id !== 'preset') {
    if (event.target.classList.contains('block-count') || event.target.classList.contains('block-distance')) $('preset').value = 'custom';
    updateFromForm();
  }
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
$('add-block').addEventListener('click', () => { if ($('blocks').children.length >= 20) return; addBlock({ count: 1, distance: 200 }); $('preset').value = 'custom'; updateFromForm(); });
$('blocks').addEventListener('click', event => {
  if (!event.target.closest('.remove-block') || $('blocks').children.length <= 1) return;
  event.target.closest('.block-row').remove();
  updateBlockLabels();
  $('preset').value = 'custom';
  updateFromForm();
});
$('previous').addEventListener('click', () => { if (valid) { selected = Math.max(0, selected - 1); render(); } });
$('next').addEventListener('click', () => { if (valid) { selected = Math.min(session.rows.length - 1, selected + 1); render(); } });
$('session-rows').addEventListener('click', event => {
  const button = event.target.closest('[data-select]');
  if (button && valid) { selected = Number(button.dataset.select); render(); }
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
  calibration[plan.lane] = defaultAnchors();
  cancelMapAction();
  persist();
  if (valid) render();
});
$('cancel-map-action').addEventListener('click', cancelMapAction);
$('track-map').addEventListener('click', clickMap);
document.addEventListener('keydown', event => { if (event.key === 'Escape') cancelMapAction(); });
$('share').addEventListener('click', async () => {
  if (!valid) return;
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ session: JSON.stringify(packageState()) }).toString();
  try {
    await navigator.clipboard.writeText(url.href);
    notify('Enlace copiado. Incluye el entrenamiento y las referencias de los tres carriles.');
    $('share-fallback').hidden = true;
  } catch {
    $('share-fallback').hidden = false;
    $('share-url').value = url.href;
    $('share-url').focus();
    $('share-url').select();
    notify('Copia el enlace para compartir este entrenamiento.');
  }
});
window.addEventListener('hashchange', () => {
  const shared = new URLSearchParams(location.hash.slice(1)).get('session');
  if (!shared) return;
  try {
    ({ plan, calibration } = readPackage(shared));
    selected = 0;
    valid = true;
    $('form-error').hidden = true;
    cancelMapAction();
    writeForm();
    render();
    notify('Entrenamiento del enlace cargado.');
  } catch { notify('El enlace no es válido. Se conserva tu sesión actual.'); }
});
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(drawMap).observe($('track-map'));
