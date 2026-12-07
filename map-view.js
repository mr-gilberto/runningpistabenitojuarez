import { formatMeters, formatTrackDistance, positionInLap, kilometerStops, mod } from './core.js';
import { MAP_WIDTH, MAP_HEIGHT, TRACK_SHAPE, TRACES, pointAtDistance, describeTrackPoint, routePath } from './map.js';
import { groupSessionStops, layoutLabels, seriesText } from './map-presentation.js';

const $ = id => document.getElementById(id);
const attributes = (element, values) => Object.entries(values).forEach(([name, value]) => element.setAttribute(name, value));
const outlinePath = trace => trace.points.map((point, index) => (index ? 'L' : 'M') + point.x.toFixed(2) + ',' + point.y.toFixed(2)).join(' ');

export function renderPreviewPosition({ plan, session, calibration, distance }) {
  const anchors = calibration[plan.lane];
  const station = mod(plan.start + plan.direction * distance, session.length);
  const point = pointAtDistance(plan.lane, station, session.length, anchors);
  const path = (start, span) => routePath(plan.lane, start, span, plan.direction, session.length, anchors);
  const remainder = mod(distance, session.length);
  $('full-work').setAttribute('d', distance >= session.length ? path(0, session.length) : '');
  $('work-path').setAttribute('d', distance > 0 ? path(plan.start, remainder || (distance >= session.length ? session.length : 0)) : '');
  $('runner-marker').setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') scale(' + ($('runner-marker').dataset.iconScale || 1) + ')');
  $('selected-start').textContent = '0 m';
  $('selected-finish').textContent = formatMeters(remainder) + ' m';
  $('selected-route').textContent = formatTrackDistance(distance, session.length);
  $('next-start').textContent = 'Recorrido continuo · ' + formatMeters(distance) + ' m desde tu salida';
  $('guide-start-label').textContent = 'SALIDA DEL RECORRIDO';
  $('guide-finish-label').textContent = 'POSICIÓN SIMULADA';
  $('distance-progress').value = distance;
  $('distance-progress').setAttribute('aria-valuetext', formatMeters(distance) + ' metros recorridos. Posición ' + formatMeters(remainder) + ' metros dentro de la vuelta.');
  $('progress-value').textContent = formatMeters(distance) + ' m';
  $('map-title').textContent = 'Recorrido simulado: ' + formatMeters(distance) + ' metros. Posición ' + formatMeters(remainder) + ' metros dentro de la vuelta desde tu salida.';
}

function stopLines(stop) {
  const lines = [];
  if (stop.distance !== undefined) lines.push(stop.route);
  if (stop.kilometers?.length) lines.push(stop.lapCount + ' vueltas + ' + formatMeters(stop.remainder) + ' m');
  const phrase = (word, values) => values.length > 2 ? word + ' de ' + values.length + ' series'
    : word + (values.length === 1 ? ' serie ' : ' series ') + values.join(', ');
  if (stop.finishes?.length) lines.push(phrase('Final', stop.finishes));
  if (stop.starts?.length) lines.push(phrase('Inicio', stop.starts));
  return lines;
}

export function renderTrackMap({ plan, session, selected, calibration, view, filter, activePoint, previewDistance, previewMax, showTicks }) {
  const row = session.rows[selected];
  const anchors = calibration[plan.lane];
  const point = station => pointAtDistance(plan.lane, station, session.length, anchors);
  const relative = station => positionInLap(station, plan.start, session.length, plan.direction);
  const tracePath = (start, distance) => routePath(plan.lane, start, distance, plan.direction, session.length, anchors);
  const svg = $('track-map');
  const bounds = svg.getBoundingClientRect();
  const matrix = svg.getScreenCTM();
  const scale = Math.max(.1, Math.min(bounds.width / MAP_WIDTH, bounds.height / MAP_HEIGHT));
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
  $('finish-legend').textContent = view === 'distance' ? 'Tu llegada' : view === 'km' ? 'Final de kilómetro' : 'Final de una serie';
  $('runner-legend').hidden = view !== 'km';
  $('runner-marker').toggleAttribute('hidden', view !== 'km');
  $('start-marker').toggleAttribute('hidden', view !== 'one' || filter === 'finishes');
  $('finish-marker').toggleAttribute('hidden', view !== 'one' || filter === 'starts');
  $('finish-number').toggleAttribute('hidden', view !== 'one' || filter === 'starts');
  $('other-finishes').replaceChildren();
  $('zero-mark').replaceChildren();
  const start = point(row.start);
  const finish = point(row.finish);
  attributes($('start-marker'), { cx: start.x, cy: start.y, r: 13 / scale });
  attributes($('finish-marker'), { cx: finish.x, cy: finish.y, r: 15 / scale });
  attributes($('finish-number'), { x: finish.x, y: finish.y, 'font-size': 9 / scale });
  $('finish-number').textContent = 'FIN';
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
    stops = [{ key: 'distance-finish', station: row.finish, distance: row.distance,
      route: formatTrackDistance(row.distance, session.length), starts: [], finishes: [] }];
  } else if (view === 'km') {
    stops = kilometerStops(plan.start, session.length, plan.direction, previewMax).map(stop => ({
      key: 'km-' + stop.kilometer, station: stop.station, starts: [], finishes: [], kilometers: [stop.kilometer], travel: stop.travel,
      lapCount: Math.floor(stop.travel / session.length), remainder: mod(stop.travel, session.length),
    }));
  } else stops = groupSessionStops(view === 'one' ? [row] : session.rows, filter);
  const priority = [...stops].sort((a, b) => Number(b.key === activePoint) - Number(a.key === activePoint));
  const visible = priority.slice(0, 16);
  const initialLocal = local(initial);
  const blockers = [
    { x: initialLocal.x - 40, y: initialLocal.y - 25, width: 80, height: 64 },
    ...visible.map(stop => { const mark = local(point(stop.station)); return { x: mark.x - 8, y: mark.y - 8, width: 16, height: 16 }; }),
  ];
  const labels = layoutLabels(visible.map(stop => ({
    ...stop, ...local(point(stop.station)), width: bounds.width < 450 ? 124 : 132,
    height: Math.max(44, 28 + stopLines(stop).length * 13),
  })), bounds.width, bounds.height, blockers, TRACES[plan.lane].points.filter((_, index) => index % 11 === 0).map(item => {
    const mark = local(item); return { x: mark.x - 11, y: mark.y - 11, width: 22, height: 22 };
  }));
  $('landmark-labels').innerHTML = [
    { label: 'CANCHA SUPERIOR', offset: -210 },
    { label: 'CANCHA INFERIOR', offset: 210 },
  ].map(item => ({ ...item, x: TRACK_SHAPE.centerX - item.offset * Math.sin(TRACK_SHAPE.rotation), y: TRACK_SHAPE.centerY + item.offset * Math.cos(TRACK_SHAPE.rotation) })).filter(item => {
    const mark = local(item);
    return !labels.some(label => mark.x + 60 > label.x && mark.x - 60 < label.x + label.width && mark.y + 10 > label.y && mark.y - 10 < label.y + label.height);
  }).map(item => '<text class="landmark-label" x="' + item.x + '" y="' + item.y + '" text-anchor="middle" font-size="' + 10 / scale + '">' + item.label + '</text>').join('');
  $('stop-labels').innerHTML = labels.map(label => {
    const mark = point(label.station);
    const box = natural(label);
    const title = label.distance !== undefined ? 'Final · ' + formatMeters(label.distance) + ' m'
      : label.kilometers ? 'Km ' + label.kilometers.join(', ') : formatMeters(relative(label.station)) + ' m';
    const text = title + '. ' + stopLines(label).join('. ');
    const edge = natural({
      x: Math.max(label.x, Math.min(label.x + label.width, local(mark).x)),
      y: Math.max(label.y, Math.min(label.y + label.height, local(mark).y)),
    });
    return '<g class="stop-label' + (label.key === activePoint ? ' active' : '') + '" data-point="' + label.key
      + '" role="button" tabindex="0" aria-label="' + text + '"><path class="stop-leader" d="M' + mark.x + ',' + mark.y + 'L' + edge.x + ',' + edge.y + '"/>'
      + '<circle class="stop-dot" cx="' + mark.x + '" cy="' + mark.y + '" r="' + 4 / scale + '"/>'
      + '<rect x="' + box.x + '" y="' + box.y + '" width="' + label.width / scale + '" height="' + label.height / scale + '" rx="' + 7 / scale + '"/>'
      + '<text x="' + (box.x + 10 / scale) + '" y="' + (box.y + 18 / scale) + '" font-size="' + 13 / scale + '" class="stop-distance">' + title + '</text>'
      + stopLines(label).map((line, index) => '<text x="' + (box.x + 10 / scale) + '" y="' + (box.y + (34 + index * 13) / scale)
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
    const clear = !labels.some(label => tagLocal.x > label.x - 20 && tagLocal.x < label.x + label.width + 20 && tagLocal.y > label.y - 12 && tagLocal.y < label.y + label.height + 12)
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
  $('point-picker').innerHTML = '<option value="">Elige una marca para ver el detalle</option>' + stops.map(stop => '<option value="' + stop.key + '">' + (stop.distance !== undefined ? 'Final de ' + formatMeters(stop.distance) + ' m' : stop.kilometers ? 'Km ' + stop.kilometers.join(', ') : formatMeters(relative(stop.station)) + ' m') + ' · ' + stopLines(stop).join(' · ') + '</option>').join('');
  $('point-picker').value = activePoint || priorPicker;
  $('point-density').hidden = stops.length <= labels.length;
  $('point-density').textContent = 'Mapa: ' + labels.length + ' de ' + stops.length + ' puntos. Elige cualquier marca en el selector para verla sin superponer etiquetas.';
  const active = stops.find(stop => stop.key === activePoint);
  $('point-detail').hidden = !active;
  if (active) {
    $('point-title').textContent = active.distance !== undefined ? 'Aquí completas ' + formatMeters(active.distance) + ' m'
      : active.kilometers ? 'Aquí terminas el kilómetro ' + active.kilometers.join(', ') : formatMeters(relative(active.station)) + ' m dentro de la vuelta desde tu salida';
    const descriptions = [describeTrackPoint(plan.lane, active.station, session.length, anchors) + '.'];
    if (active.distance !== undefined) descriptions.push('Desde tu salida: ' + active.route + '.');
    if (active.kilometers) descriptions.push('Final del kilómetro ' + active.kilometers.join(', ') + '.');
    if (active.starts.length) descriptions.push(active.starts.length === 1 ? 'Aquí empieza la serie ' + active.starts[0] + '.' : 'Aquí empiezan las series ' + active.starts.join(', ') + '.');
    if (active.finishes.length) descriptions.push(active.finishes.length === 1 ? 'Aquí termina la serie ' + active.finishes[0] + '.' : 'Aquí terminan las series ' + active.finishes.join(', ') + '.');
    const samePoint = active.starts.filter(number => active.finishes.includes(number));
    if (samePoint.length) {
      const example = session.rows[samePoint[0] - 1];
      descriptions.push('La serie ' + samePoint[0] + ' recorre ' + formatMeters(example.distance) + ' m y regresa a este punto después de ' + (example.laps === 1 ? 'una vuelta completa.' : example.laps + ' vueltas completas.'));
    }
    $('point-summary').textContent = descriptions.join(' ');
    const series = [...new Set([...active.starts, ...active.finishes])].sort((a, b) => a - b);
    $('point-series-field').hidden = !series.length;
    $('point-series').innerHTML = '<option value="">Elige la serie</option>' + series.map(number => '<option value="' + (number - 1) + '">Serie ' + number + (active.starts.includes(number) ? ' · empieza aquí' : '') + (active.finishes.includes(number) ? ' · termina aquí' : '') + '</option>').join('');
  }
  if (view === 'km') renderPreviewPosition({ plan, session, calibration, distance: previewDistance });
  else $('map-title').textContent = view === 'distance'
    ? 'Recorrer ' + formatMeters(row.distance) + ' metros desde tu salida. ' + formatTrackDistance(row.distance, session.length) + '. ' + describeTrackPoint(plan.lane, row.finish, session.length, anchors) + '.'
    : 'Series sobre la pista. Los metros se cuentan dentro de una vuelta desde tu salida. Serie seleccionada ' + (selected + 1) + '. Inicio ' + formatMeters(relative(row.start)) + ' metros. Final ' + formatMeters(relative(row.finish)) + ' metros.';
  return stops;
}
