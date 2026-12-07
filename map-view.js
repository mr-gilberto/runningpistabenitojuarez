import { formatMeters, formatTrackDistance, positionInLap, kilometerStops, mod } from './core.js';
import { MAP_WIDTH, MAP_HEIGHT, TRACK_SHAPE, TRACES, pointAtDistance, describeTrackPoint, routePath } from './map.js';
import { sessionMarkerStops, seriesColorToken, groupKilometerStops, layoutLabels, markerNumber } from './map-presentation.js';

const $ = id => document.getElementById(id);
const attributes = (element, values) => Object.entries(values).forEach(([name, value]) => element.setAttribute(name, value));
const outlinePath = trace => trace.points.map((point, index) => (index ? 'L' : 'M') + point.x.toFixed(2) + ',' + point.y.toFixed(2)).join(' ');

export function renderPreviewPosition({ plan, session, calibration, distance, calculator = false }) {
  const anchors = calibration[plan.lane];
  const station = mod(plan.start + plan.direction * distance, session.length);
  const point = pointAtDistance(plan.lane, station, session.length, anchors);
  const path = (start, span) => routePath(plan.lane, start, span, plan.direction, session.length, anchors);
  const remainder = mod(distance, session.length);
  $('full-work').setAttribute('d', distance >= session.length ? path(0, session.length) : '');
  $('work-path').setAttribute('d', distance > 0 ? path(plan.start, remainder || (distance >= session.length ? session.length : 0)) : '');
  $('runner-marker').setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') scale(' + ($('runner-marker').dataset.iconScale || 1) + ')');
  if (calculator) {
    const current = Math.min(session.rows.length, Math.floor(distance / session.rows[0].distance) + 1);
    $('calculator-progress').textContent = formatMeters(distance) + ' / ' + formatMeters(session.workDistance) + ' m · vuelta ' + current + '/' + session.rows.length;
    $('map-title').textContent = 'Recorrido simulado: ' + formatMeters(distance) + ' de ' + formatMeters(session.workDistance) + ' metros. Vuelta ' + current + ' de ' + session.rows.length + '.';
    return;
  }
  $('selected-start').textContent = '0 m';
  $('selected-finish').textContent = formatMeters(remainder) + ' m';
  $('selected-route').textContent = formatTrackDistance(distance, session.length);
  $('next-start').textContent = 'Recorrido continuo · ' + formatMeters(distance) + ' m desde tu salida';
  $('guide-start-label').textContent = 'Salida del recorrido';
  $('guide-finish-label').textContent = 'Posición simulada';
  $('distance-progress').value = distance;
  $('distance-progress').setAttribute('aria-valuetext', formatMeters(distance) + ' metros recorridos. Posición ' + formatMeters(remainder) + ' metros dentro de la vuelta.');
  $('progress-value').textContent = formatMeters(distance) + ' m';
  $('map-title').textContent = 'Recorrido simulado: ' + formatMeters(distance) + ' metros. Posición ' + formatMeters(remainder) + ' metros dentro de la vuelta desde tu salida.';
}

function stopLines(stop, unit = 'serie') {
  const lines = [];
  if (stop.distance !== undefined) lines.push(stop.route);
  if (stop.kilometers?.length) lines.push(stop.kilometers.length > 1 ? 'Coinciden en este punto' : stop.lapCount + ' vueltas + ' + formatMeters(stop.remainder) + ' m');
  const phrase = (word, values) => values.length > 2 ? word + ' de ' + values.length + ' ' + unit + 's'
    : word + (values.length === 1 ? ' de la ' + unit + ' ' : ' de las ' + unit + 's ') + values.join(', ');
  if (stop.finishes?.length) lines.push(phrase('Llegada', stop.finishes));
  if (stop.starts?.length) lines.push(phrase('Salida', stop.starts));
  return lines;
}

export function renderTrackMap({ plan, session, selected, calibration, view, filter, activePoint, previewDistance, previewMax, showTicks, previewActive = false }) {
  const row = session.rows[selected];
  const unit = view === 'distance' ? 'vuelta' : 'serie';
  const describeStop = stop => stopLines(stop, unit);
  const anchors = calibration[plan.lane];
  const point = station => pointAtDistance(plan.lane, station, session.length, anchors);
  const relative = station => positionInLap(station, plan.start, session.length, plan.direction);
  const tracePath = (start, distance) => routePath(plan.lane, start, distance, plan.direction, session.length, anchors);
  const svg = $('track-map');
  svg.closest('.map-stage').style.setProperty('--route-color', view === 'km' ? 'var(--start)' : seriesColorToken(selected + 1));
  const bounds = svg.getBoundingClientRect();
  const matrix = svg.getScreenCTM();
  const scale = Math.max(.1, matrix ? Math.abs(matrix.a) : Math.min(bounds.width / MAP_WIDTH, bounds.height / MAP_HEIGHT));
  const local = item => ({ x: item.x * scale + (matrix?.e || bounds.left) - bounds.left, y: item.y * scale + (matrix?.f || bounds.top) - bounds.top });
  const natural = item => ({ x: (item.x - (matrix?.e || bounds.left) + bounds.left) / scale, y: (item.y - (matrix?.f || bounds.top) + bounds.top) / scale });
  $('track-infield').setAttribute('d', outlinePath(TRACES[0]) + 'Z');
  $('track-surface').setAttribute('d', outlinePath(TRACES[1]));
  $('lane-lines').innerHTML = TRACES.map((trace, index) => '<path class="lane-line' + (index === plan.lane ? ' active' : '') + '" d="' + outlinePath(trace) + '"/>').join('');
  $('full-work').setAttribute('d', row.distance >= session.length ? tracePath(0, session.length) : '');
  $('work-path').setAttribute('d', tracePath(row.start, row.distance >= session.length && row.remainder === 0 ? session.length : row.remainder));
  const showJog = view !== 'km' && plan.recovery.mode === 'jog' && plan.recovery.distance > 0 && selected < session.rows.length - 1;
  $('full-jog').setAttribute('d', showJog && plan.recovery.distance >= session.length ? tracePath(0, session.length) : '');
  $('jog-path').setAttribute('d', showJog ? tracePath(row.finish, mod(plan.recovery.distance, session.length)) : '');
  $('jog-legend').hidden = !showJog;
  $('finish-legend').textContent = view === 'distance' ? 'Fin de vuelta' : 'Llegada';
  $('start-legend').hidden = view === 'km';
  $('start-legend-text').textContent = view === 'distance' ? 'Inicio de vuelta' : 'Salida de serie';
  $('marker-unit').hidden = false;
  $('marker-unit').textContent = view === 'distance' ? 'Número = vuelta' : view === 'km' ? 'Número = km' : 'Número = serie';
  const showPreview = view === 'km' || (view === 'distance' && previewActive);
  $('runner-legend').hidden = !showPreview;
  $('runner-marker').toggleAttribute('hidden', !showPreview);
  $('other-finishes').replaceChildren();
  $('zero-mark').replaceChildren();
  $('runner-marker').dataset.iconScale = 1 / scale;

  const initial = point(plan.start);
  attributes($('start-hit'), { cx: initial.x, cy: initial.y, r: 24 / scale });
  attributes($('start-grip'), { cx: initial.x, cy: initial.y, r: 15 / scale });
  attributes($('start-person'), { x: initial.x - 12 / scale, y: initial.y - 15 / scale, width: 24 / scale, height: 28 / scale });
  attributes($('start-caption'), { x: initial.x, y: initial.y + 31 / scale, 'font-size': 10 / scale });
  attributes($('initial-start-handle'), {
    'aria-valuemax': session.length - .1, 'aria-valuenow': plan.start,
    'aria-valuetext': 'Salida elegida. Desplazamiento de ' + formatMeters(plan.start) + ' metros desde el inicio calibrado.',
  });

  // Duplicate destinations share one visual dot, rather than overprinting labels.
  let stops;
  if (view === 'distance') {
    stops = sessionMarkerStops(session.rows, 'both', selected);
  } else if (view === 'km') {
    stops = groupKilometerStops(kilometerStops(plan.start, session.length, plan.direction, previewMax), session.length);
  } else stops = sessionMarkerStops(view === 'one' ? [row] : session.rows, filter, selected);
  const colorFor = stop => stop.distance !== undefined ? 'var(--finish)' : seriesColorToken(parseInt(markerNumber(stop, selected + 1, session.length), 10));
  const focused = stops.find(stop => stop.key === activePoint)
    || (filter === 'starts' ? stops.find(stop => stop.starts.includes(selected + 1)) : stops.find(stop => stop.finishes.includes(selected + 1)))
    || stops.find(stop => stop.finishes.includes(selected + 1))
    || stops.find(stop => stop.starts.includes(selected + 1)) || stops[0];
  const rank = stop => Number(stop.key === focused?.key) * 4 + Number(stop.finishes.includes(selected + 1) || stop.starts.includes(selected + 1));
  const priority = [...stops].sort((a, b) => rank(b) - rank(a));
  const visible = priority.slice(0, view === 'distance' ? 100 : 16);
  const initialLocal = local(initial);
  const startBlocker = { x: initialLocal.x - 40, y: initialLocal.y - 25, width: 80, height: 64 };
  const markers = layoutLabels(visible.map(stop => ({ ...stop, ...local(point(stop.station)), width: 18, height: 18 })), bounds.width, bounds.height, [startBlocker], [], true);
  const blockers = [startBlocker, ...markers,
    ...visible.map(stop => { const mark = local(point(stop.station)); return { x: mark.x - 4, y: mark.y - 4, width: 8, height: 8 }; })];
  const labels = layoutLabels((focused ? [focused] : []).map(stop => ({
    ...stop, ...local(point(stop.station)), width: bounds.width < 450 ? 124 : 132,
    height: Math.max(44, 28 + describeStop(stop).length * 13),
  })), bounds.width, bounds.height, blockers, TRACES[plan.lane].points.filter((_, index) => index % 11 === 0).map(item => {
    const mark = local(item); return { x: mark.x - 11, y: mark.y - 11, width: 22, height: 22 };
  }));
  $('stop-markers').innerHTML = markers.map(marker => {
    const mark = point(marker.station);
    const center = natural({ x: marker.x + 9, y: marker.y + 9 });
    const number = markerNumber(marker, selected + 1, session.length);
    const fontSize = Math.min(9, 13 / (number.length * .65));
    const title = marker.distance !== undefined ? 'Vuelta ' + number + ' de llegada. Final de ' + formatMeters(marker.distance) + ' metros'
      : marker.kilometers ? 'Kilómetro ' + marker.kilometers.join(', ') : formatMeters(relative(marker.station)) + ' metros. ' + describeStop(marker).join('. ');
    const displaced = Math.hypot(local(mark).x - marker.x - 9, local(mark).y - marker.y - 9) > 1;
    return '<g class="stop-marker' + (marker.kind === 'start' ? ' is-start' : '') + (marker.key === focused?.key ? ' active' : '') + '" data-kind="' + (marker.kind || 'finish') + '" style="--series-color:' + colorFor(marker) + '" data-point="' + marker.key + '" role="button" tabindex="0" aria-label="' + title + '">'
      + (displaced ? '<path class="stop-leader" d="M' + mark.x + ',' + mark.y + 'L' + center.x + ',' + center.y + '"/><circle class="stop-dot" cx="' + mark.x + '" cy="' + mark.y + '" r="' + 2 / scale + '"/>' : '')
      + '<circle class="stop-hit" cx="' + center.x + '" cy="' + center.y + '" r="' + 14 / scale + '"/>'
      + '<circle class="stop-badge" cx="' + center.x + '" cy="' + center.y + '" r="' + 9 / scale + '"/>'
      + '<text class="stop-badge-number" x="' + center.x + '" y="' + center.y + '" font-size="' + fontSize / scale + '" text-anchor="middle" dominant-baseline="central"'
      + (number.length > 2 ? ' textLength="' + 12 / scale + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + number + '</text></g>';
  }).join('');
  $('shared-legend').hidden = !stops.some(stop => markerNumber(stop, selected + 1, session.length).endsWith('+'));
  $('landmark-labels').innerHTML = [
    { label: 'Cancha superior', offset: -210 },
    { label: 'Cancha inferior', offset: 210 },
  ].map(item => ({ ...item, x: TRACK_SHAPE.centerX - item.offset * Math.sin(TRACK_SHAPE.rotation), y: TRACK_SHAPE.centerY + item.offset * Math.cos(TRACK_SHAPE.rotation) })).filter(item => {
    const mark = local(item);
    return !labels.some(label => mark.x + 60 > label.x && mark.x - 60 < label.x + label.width && mark.y + 10 > label.y && mark.y - 10 < label.y + label.height);
  }).map(item => '<text class="landmark-label" x="' + item.x + '" y="' + item.y + '" text-anchor="middle" font-size="' + 10 / scale + '">' + item.label + '</text>').join('');
  $('stop-labels').innerHTML = labels.map(label => {
    const mark = point(label.station);
    const box = natural(label);
    const title = label.distance !== undefined ? 'Final · ' + formatMeters(label.distance) + ' m'
      : label.kilometers ? 'Km ' + label.kilometers.join(', ') : formatMeters(relative(label.station)) + ' m';
    const text = title + '. ' + describeStop(label).join('. ');
    const edge = natural({
      x: Math.max(label.x, Math.min(label.x + label.width, local(mark).x)),
      y: Math.max(label.y, Math.min(label.y + label.height, local(mark).y)),
    });
    return '<g class="stop-label active" style="--series-color:' + colorFor(label) + '" data-point="' + label.key
      + '" role="button" tabindex="0" aria-label="' + text + '"><path class="stop-leader" d="M' + mark.x + ',' + mark.y + 'L' + edge.x + ',' + edge.y + '"/>'
      + '<rect x="' + box.x + '" y="' + box.y + '" width="' + label.width / scale + '" height="' + label.height / scale + '" rx="' + 7 / scale + '"/>'
      + '<text x="' + (box.x + 10 / scale) + '" y="' + (box.y + 18 / scale) + '" font-size="' + 13 / scale + '" class="stop-distance">' + title + '</text>'
      + describeStop(label).map((line, index) => '<text x="' + (box.x + 10 / scale) + '" y="' + (box.y + (34 + index * 13) / scale)
        + '" font-size="' + 11 / scale + '" class="stop-description">' + line + '</text>').join('') + '</g>';
  }).join('');

  $('direction-arrows').innerHTML = [.1, .42, .76].map(portion => {
    const a = point(session.length * portion);
    const b = point(session.length * portion + plan.direction * 2);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const wing = offset => ({ x: a.x - Math.cos(angle + offset) * 9 / scale, y: a.y - Math.sin(angle + offset) * 9 / scale });
    const left = wing(.65); const right = wing(-.65);
    return '<path class="direction-arrow" d="M' + left.x + ',' + left.y + 'L' + a.x + ',' + a.y + 'L' + right.x + ',' + right.y + '"/>';
  }).join('');
  $('reference-ticks').innerHTML = showTicks ? Array.from({ length: Math.floor((session.length - 1) / 50) }, (_, index) => {
    const offset = (index + 1) * 50;
    const station = mod(plan.start + plan.direction * offset, session.length);
    const a = point(station);
    const before = point(station - 1);
    const after = point(station + 1);
    const dx = after.x - before.x; const dy = after.y - before.y;
    const norm = Math.hypot(dx, dy);
    let nx = -dy / norm; let ny = dx / norm;
    if (nx * (a.x - TRACK_SHAPE.centerX) + ny * (a.y - TRACK_SHAPE.centerY) < 0) { nx = -nx; ny = -ny; }
    const tag = { x: a.x + nx * 21 / scale, y: a.y + ny * 21 / scale };
    const tagLocal = local(tag);
    const clear = tagLocal.y >= 53 && tagLocal.y <= bounds.height - 47 && tagLocal.x >= 20 && tagLocal.x <= bounds.width - 20
      && ![...labels, ...markers, startBlocker].some(label => tagLocal.x > label.x - 20 && tagLocal.x < label.x + label.width + 20 && tagLocal.y > label.y - 12 && tagLocal.y < label.y + label.height + 12)
      && !stops.some(stop => Math.hypot(local(point(stop.station)).x - tagLocal.x, local(point(stop.station)).y - tagLocal.y) < 38);
    return '<path class="reference-tick" d="M' + (a.x - nx * 6 / scale) + ',' + (a.y - ny * 6 / scale) + 'L' + (a.x + nx * 6 / scale) + ',' + (a.y + ny * 6 / scale) + '"/>'
      + (clear ? '<text class="reference-number" x="' + tag.x + '" y="' + tag.y + '" font-size="' + 10 / scale + '" text-anchor="middle">' + offset + ' m</text>' : '');
  }).join('') : '';
  $('physical-marks').innerHTML = anchors.filter(anchor => anchor.measured).map(anchor => {
    const mark = point(anchor.distance);
    return '<circle class="physical-mark" cx="' + mark.x + '" cy="' + mark.y + '" r="' + 3 / scale + '"/>';
  }).join('');
  const measured = anchors.filter(anchor => anchor.measured).length;
  $('calibration-status').textContent = measured
    ? measured + (measured === 1 ? ' referencia física en este carril.' : ' referencias físicas en este carril.') + ' Las posiciones entre referencias son interpoladas.'
    : 'Esquema orientativo. El inicio habitual está en la curva superior derecha. Las marcas físicas medidas ayudan a afinar las posiciones.';
  $('anchor-list').innerHTML = anchors.filter(anchor => anchor.measured).map(anchor => '<span>' + formatMeters(anchor.distance) + ' m</span>').join('');
  const priorPicker = $('point-picker').value;
  $('point-picker').innerHTML = '<option value="">Elige una marca para ver el detalle</option>' + stops.map(stop => '<option value="' + stop.key + '">' + (stop.distance !== undefined ? 'Final de ' + formatMeters(stop.distance) + ' m' : stop.kilometers ? 'Km ' + stop.kilometers.join(', ') : formatMeters(relative(stop.station)) + ' m') + ' · ' + describeStop(stop).join(' · ') + '</option>').join('');
  $('point-picker').value = activePoint || priorPicker;
  $('point-density').hidden = stops.length <= markers.length;
  $('point-density').textContent = 'Mapa: ' + markers.length + ' de ' + stops.length + ' puntos. Elige cualquier marca en el selector para verla sin superponer etiquetas.';
  const active = stops.find(stop => stop.key === activePoint);
  $('point-detail').hidden = !active;
  if (active) {
    $('point-title').textContent = active.distance !== undefined ? 'Aquí completas ' + formatMeters(active.distance) + ' m'
      : active.kilometers ? 'Aquí terminas el kilómetro ' + active.kilometers.join(', ') : formatMeters(relative(active.station)) + ' m dentro de la vuelta desde tu salida';
    const descriptions = [describeTrackPoint(plan.lane, active.station, session.length, anchors) + '.'];
    if (active.distance !== undefined) descriptions.push('Terminas en la vuelta ' + markerNumber(active, selected + 1, session.length) + '. Desde tu salida: ' + active.route + '.');
    if (active.kilometers) descriptions.push('Final del kilómetro ' + active.kilometers.join(', ') + '.');
    if (active.kilometers?.length > 1) descriptions.push(...active.kilometers.map(kilometer => kilometer + ' km: ' + formatTrackDistance(kilometer * 1000, session.length) + '.'));
    if (active.starts.length) descriptions.push(active.starts.length === 1 ? 'Aquí empieza la ' + unit + ' ' + active.starts[0] + '.' : 'Aquí empiezan las ' + unit + 's ' + active.starts.join(', ') + '.');
    if (active.finishes.length) descriptions.push(active.finishes.length === 1 ? 'Aquí termina la ' + unit + ' ' + active.finishes[0] + '.' : 'Aquí terminan las ' + unit + 's ' + active.finishes.join(', ') + '.');
    const samePoint = [...new Set([...active.starts, ...active.finishes])].filter(number => Math.abs(session.rows[number - 1].start - session.rows[number - 1].finish) < 1e-7);
    if (samePoint.length) {
      const example = session.rows[samePoint[0] - 1];
      descriptions.push('El recorrido de ' + formatMeters(example.distance) + ' m empieza y termina en este mismo punto.');
    }
    $('point-summary').textContent = descriptions.join(' ');
    const series = [...new Set([...active.starts, ...active.finishes])].sort((a, b) => a - b);
    $('point-series-field').hidden = !series.length;
    $('point-series-label').textContent = 'Abrir una ' + unit + ' de este punto';
    $('point-series').innerHTML = '<option value="">Elige la ' + unit + '</option>' + series.map(number => '<option value="' + (number - 1) + '">' + (view === 'distance' ? 'Vuelta ' : 'Serie ') + number + (active.starts.includes(number) ? ' · empieza aquí' : '') + (active.finishes.includes(number) ? ' · termina aquí' : '') + '</option>').join('');
  }
  if (showPreview) renderPreviewPosition({ plan, session, calibration, distance: previewDistance, calculator: view === 'distance' });
  else $('map-title').textContent = view === 'distance'
    ? session.rows.length + (session.rows.length === 1 ? ' vuelta de ' : ' vueltas de ') + formatMeters(row.distance) + ' metros. Total: ' + formatMeters(session.workDistance) + ' metros. Vuelta seleccionada ' + (selected + 1) + '. Inicio ' + formatMeters(relative(row.start)) + ' metros. Llegada ' + formatMeters(relative(row.finish)) + ' metros desde la salida inicial.'
    : 'Series sobre la pista. Los metros se cuentan dentro de una vuelta desde tu salida. Serie seleccionada ' + (selected + 1) + '. Inicio ' + formatMeters(relative(row.start)) + ' metros. Final ' + formatMeters(relative(row.finish)) + ' metros.';
  return stops;
}
