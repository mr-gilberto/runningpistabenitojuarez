import { formatMeters, formatTime, formatTrackDistance, positionInLap, kilometerStops, mod } from './core.js?v=km-input';
import { MAP_WIDTH, MAP_HEIGHT, MAP_SCALE, TRACK_METERS, TRACK_SHAPE, TRACES, pointAtDistance, describeTrackPoint, routePath } from './map.js';
import { formatElapsed, sessionMarkerStops, seriesColorToken, groupKilometerStops, layoutStart, layoutLabels, labelLeader, markerNumber, walkInstruction, checkpointLabel, startTimeLabel, kilometerLabel, runStopLabel, runDistanceText, finishCue, trackMark, completedLaps } from './map-presentation.js?v=km-input';
import { calculatorPosition } from './playback.js';

const $ = id => document.getElementById(id);
const attributes = (element, values) => Object.entries(values).forEach(([name, value]) => element.setAttribute(name, value));
const measure = document.createElement('canvas').getContext('2d');
function textWidth(text, title = false) {
  measure.font = (title ? '750 13px' : '650 12px') + ' Inter, system-ui, sans-serif';
  return Math.ceil(measure.measureText(text).width);
}

// The wall follows the infield except for a tapered recess on the northwest bend.
// Only the wall turns inward. The running lines and their distance scale stay circular.
function infieldWallPath(radius, straight) {
  const half = straight / 2;
  const arc = `A${radius} ${radius} 0 0 1`;
  const northwest = (degrees, inset = 0) => {
    const angle = degrees * Math.PI / 180;
    const r = radius - inset;
    return `${-r * Math.sin(angle)} ${-half - r * Math.cos(angle)}`;
  };
  return [
    `M${-radius} ${-half}`, arc, northwest(62),
    'C', northwest(56), northwest(50.2, 1.84), northwest(44.5, 2.25),
    'L', northwest(44.5), arc, `${radius} ${-half}`,
    `V${half}`, arc, `${-radius} ${half}Z`,
  ].join(' ');
}

function renderVenue(lane) {
  const plan = $('site-plan');
  const { straight, radii, laneWidth, innerRadius, outerRadius, rotationDegrees } = TRACK_METERS;
  const ring = (element, radius) => attributes(element, {
    x: -radius, y: -straight / 2 - radius, width: 2 * radius, height: straight + 2 * radius, rx: radius, ry: radius,
  });
  if (!plan.hasAttribute('transform')) {
    const { centerX, centerY } = TRACK_SHAPE;
    plan.setAttribute('transform', `translate(${centerX} ${centerY}) rotate(${rotationDegrees}) scale(${MAP_SCALE})`);
    ring($('apron'), outerRadius + 2.65);
    ring($('apron-line'), outerRadius + 4.9);
    ring($('outer-curb'), outerRadius);
    ring($('track-surface'), radii.at(-1) + laneWidth / 2);
    ring($('track-infield'), innerRadius);
    $('infield-wall').setAttribute('d', infieldWallPath(innerRadius - .18, straight));
    plan.querySelectorAll('.lane-divider').forEach((divider, index) => ring(divider, radii[index] + laneWidth / 2));
  }
  ring($('active-lane'), radii[lane]);
}

export function renderPreviewPosition({ plan, session, calibration, distance, calculator = false }) {
  $('runner-marker').toggleAttribute('hidden', distance === 0);
  const anchors = calibration[plan.lane];
  const progress = calculator ? calculatorPosition(session, distance) : null;
  const station = progress?.station ?? mod(plan.start + plan.direction * distance, session.length);
  const running = progress?.lapDistance ?? distance;
  const start = calculator ? progress.row.start : plan.start;
  const point = pointAtDistance(plan.lane, station, session.length, anchors);
  const path = (start, span) => routePath(plan.lane, start, span, plan.direction, session.length, anchors);
  const remainder = mod(running, session.length);
  $('full-work').setAttribute('d', running >= session.length ? path(0, session.length) : '');
  $('work-path').setAttribute('d', running > 0 ? path(start, remainder || session.length) : '');
  $('runner-marker').classList.toggle('walking', !!progress?.walking);
  $('runner-marker').setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') scale(' + ($('runner-marker').dataset.iconScale || 1) + ')');
  if (calculator) {
    const current = progress.row.index + 1;
    const lap = session.rows.length > 1 ? ' · Rep. ' + current + '/' + session.rows.length : '';
    if (progress.walking) {
      $('calculator-progress').textContent = (progress.row.walkDirection < 0 ? 'Retrocede' : 'Avanza') + ' · ' + formatMeters(progress.walked) + ' / ' + formatMeters(progress.row.walkDistance) + ' m' + lap;
      $('map-title').textContent = walkInstruction(progress.row) + ' a pie hasta el inicio de la repetición ' + current + '.';
      return;
    }
    $('calculator-progress').textContent = formatMeters(progress.lapDistance) + ' m' + lap;
    $('map-title').textContent = 'Carrera simulada de ' + formatMeters(progress.runDistance) + ' de ' + formatMeters(session.workDistance) + ' metros. Repetición ' + current + ' de ' + session.rows.length + '.';
    return;
  }
  $('selected-start').textContent = '0 m';
  $('selected-finish').textContent = formatMeters(remainder) + ' m';
  $('selected-route').textContent = formatTrackDistance(distance, session.length);
  $('next-start').textContent = 'Recorrido continuo · ' + formatMeters(distance) + ' m desde tu salida';
  $('guide-start-label').textContent = 'Salida del recorrido';
  $('guide-finish-label').textContent = 'Posición simulada';
  $('distance-progress').value = distance;
  $('distance-progress').style.setProperty('--progress', distance / Number($('distance-progress').max) * 100 + '%');
  $('distance-progress').setAttribute('aria-valuetext', formatMeters(distance) + ' metros recorridos. Posición ' + formatMeters(remainder) + ' metros dentro de la vuelta.');
  $('progress-value').textContent = formatMeters(distance) + ' m';
  $('map-title').textContent = 'Recorrido simulado: ' + formatMeters(distance) + ' metros. Posición ' + formatMeters(remainder) + ' metros dentro de la vuelta desde tu salida.';
}

function renderStart({ initial, before, after, time, scale, local, natural, bounds, protectedAreas }) {
  const origin = local(initial);
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const norm = Math.hypot(dx, dy);
  const normal = { x: -dy / norm, y: dx / norm };
  $('start-time').textContent = time;
  const height = time ? 48 : 36;
  const width = Math.ceil(Math.max($('start-caption').getComputedTextLength() + 46, $('start-time').getComputedTextLength() + 20));
  const tag = layoutStart(origin, normal, bounds.width, bounds.height, width, protectedAreas, height);
  const box = natural(tag);
  const icon = natural(tag.icon);
  const iconX = tag.iconLeft ? 18 : width - 18;
  const tick = 6 / scale;
  const line = `M${icon.x} ${icon.y} L${initial.x} ${initial.y} M${initial.x - normal.x * tick} ${initial.y - normal.y * tick} l${2 * normal.x * tick} ${2 * normal.y * tick}`;
  $('start-line-shadow').setAttribute('d', line);
  $('start-line').setAttribute('d', line);
  attributes($('start-grip'), { cx: initial.x, cy: initial.y, r: 3.6 / scale });
  attributes($('start-target'), { cx: initial.x, cy: initial.y, r: 12 / scale });
  $('start-tag').setAttribute('transform', `translate(${box.x} ${box.y}) scale(${1 / scale})`);
  attributes($('start-tag-bg'), { width, height, rx: time ? 9 : 18 });
  attributes($('start-hit'), { width, height: height + 8 });
  attributes($('start-person'), { x: iconX - 10.5, y: time ? 3 : 7 });
  attributes($('start-caption'), { x: tag.iconLeft ? 33 : 10, y: time ? 18 : 22 });
  const blocked = [{ x: tag.x - 4, y: tag.y - 5, width: width + 8, height: tag.height + 10 }];
  for (const t of [0, .25, .5, .75]) {
    blocked.push({ x: origin.x + t * (tag.icon.x - origin.x) - 9, y: origin.y + t * (tag.icon.y - origin.y) - 9, width: 18, height: 18 });
  }
  return blocked;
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

export function renderTrackMap({ plan, session, selected, calibration, view, filter, activePoint, previewDistance, previewMax, nextKilometer, showTicks, previewActive = false, overview = false, validTime = true }) {
  const row = session.rows[selected];
  const oneRun = view === 'distance' && session.rows.length === 1;
  const singleLap = view === 'distance' && session.rows.length > 1 && !overview;
  const hasWalk = view === 'distance' && (overview ? !!session.walk : !!row.walkDistance);
  const runStart = stop => view === 'distance' && row.walkDistance && stop.starts.includes(selected + 1);
  const unit = 'serie';
  const describeStop = stop => {
    const lines = stopLines(stop, unit);
    if (stop.kilometers?.length === 1 && validTime) lines.push('Tiempo ' + formatElapsed(stop.travel * row.pace / 1000));
    return lines;
  };
  const anchors = calibration[plan.lane];
  const point = station => pointAtDistance(plan.lane, station, session.length, anchors);
  const relative = station => positionInLap(station, plan.start, session.length, plan.direction);
  const runLabel = stop => runStopLabel(stop, relative(stop.station), row, oneRun);
  const stopSummary = stop => {
    if (view === 'distance') {
      const { title, lines } = runLabel(stop);
      return [title, ...lines].join(' · ');
    }
    if (stop.kilometers) return 'Km ' + stop.kilometers.join(', ');
    return formatMeters(relative(stop.station)) + ' m · ' + describeStop(stop).join(' · ');
  };
  const tracePath = (start, distance) => routePath(plan.lane, start, distance, plan.direction, session.length, anchors);
  const svg = $('track-map');
  svg.style.setProperty('--run-line', view === 'km' ? 'white' : 'var(--first-run)');
  const bounds = svg.getBoundingClientRect();
  const matrix = svg.getScreenCTM();
  const scale = Math.max(.1, matrix ? Math.abs(matrix.a) : Math.min(bounds.width / MAP_WIDTH, bounds.height / MAP_HEIGHT));
  svg.style.setProperty('--lane-width', TRACK_METERS.laneWidth * MAP_SCALE * scale + 'px');
  const local = item => ({ x: item.x * scale + (matrix?.e ?? bounds.left) - bounds.left, y: item.y * scale + (matrix?.f ?? bounds.top) - bounds.top });
  const natural = item => ({ x: (item.x - (matrix?.e ?? bounds.left) + bounds.left) / scale, y: (item.y - (matrix?.f ?? bounds.top) + bounds.top) / scale });
  renderVenue(plan.lane);
  const shownRows = overview ? session.rows : [row];
  // Equal running distances starting at the same station trace the same path.
  const uniqueRuns = [...new Map(shownRows.map(lap => [lap.start.toFixed(4), lap])).values()];
  $('full-work').setAttribute('d', row.distance >= session.length ? tracePath(0, session.length) : '');
  $('work-path').setAttribute('d', uniqueRuns.map(lap => tracePath(lap.start, lap.remainder || session.length)).join(' '));
  const showJog = view !== 'km' && plan.recovery.mode === 'jog' && plan.recovery.distance > 0 && selected < session.rows.length - 1;
  $('full-jog').setAttribute('d', showJog && plan.recovery.distance >= session.length ? tracePath(0, session.length) : '');
  $('jog-path').setAttribute('d', showJog ? tracePath(row.finish, mod(plan.recovery.distance, session.length)) : '');
  $('jog-legend').hidden = !showJog;
  const approaches = hasWalk ? shownRows.filter(lap => lap.walkDistance) : [];
  const walkPaths = [...new Map(approaches.map(lap => [lap.origin.toFixed(4), lap])).values()];
  $('walk-path').setAttribute('d', walkPaths.map(lap => routePath(plan.lane, lap.origin, lap.walkDistance, lap.walkDirection, session.length, anchors)).join(' '));
  const arrow = (station, direction, kind) => {
    const a = point(station);
    const b = point(station + direction * 2);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const wing = offset => ({ x: a.x - Math.cos(angle + offset) * 9 / scale, y: a.y - Math.sin(angle + offset) * 9 / scale });
    const left = wing(.65); const right = wing(-.65);
    return '<path class="' + kind + '" d="M' + left.x + ',' + left.y + 'L' + a.x + ',' + a.y + 'L' + right.x + ',' + right.y + '"/>';
  };
  $('walk-arrows').innerHTML = walkPaths.map(lap => {
    const a = local(point(lap.origin));
    const b = local(point(lap.start));
    return Math.hypot(a.x - b.x, a.y - b.y) < 42 ? ''
      : arrow(lap.origin + lap.walkDirection * lap.walkDistance * .6, lap.walkDirection, 'walk-arrow');
  }).join('');
  $('walk-legend').hidden = !hasWalk;
  const detailed = oneRun || singleLap;
  const start = detailed ? row.start : plan.start;
  const time = startTimeLabel(row, session.length, view === 'km', validTime);
  $('origin-legend').textContent = 'Salida';
  $('finish-legend').textContent = view === 'km' ? (previewMax % 1000 ? 'Km · M = meta' : 'Kilómetro') : 'Meta';
  $('marker-unit').hidden = !overview;
  $('marker-unit').textContent = 'Los números indican cada repetición';
  const showPreview = view === 'km' || (view === 'distance' && previewActive);
  $('runner-legend').hidden = !showPreview;
  $('runner-marker').toggleAttribute('hidden', !showPreview);
  $('zero-mark').replaceChildren();
  $('runner-marker').dataset.iconScale = 1 / scale;

  const initial = point(start);
  attributes($('initial-start-handle'), {
    'aria-valuemax': session.length - .1, 'aria-valuenow': +start.toFixed(1) % session.length,
    'aria-valuetext': describeTrackPoint(plan.lane, start, session.length, anchors) + '. A ' + formatMeters(start) + ' metros del punto cero del carril.' + (time ? ' ' + time : ''),
  });

  // Duplicate destinations share one visual dot, rather than overprinting labels.
  let stops;
  if (view === 'distance') {
    stops = sessionMarkerStops(session.rows, 'both', selected);
  } else if (view === 'km') {
    stops = groupKilometerStops(kilometerStops(plan.start, session.length, plan.direction, previewMax), session.length);
  } else stops = sessionMarkerStops(view === 'one' ? [row] : session.rows, filter, selected);
  const colorFor = stop => stop.kilometers ? seriesColorToken(stop.kilometers[0])
    : stop.kind === 'start' ? 'var(--start)' : 'var(--finish)';
  const focused = stops.find(stop => stop.key === activePoint)
    || (view === 'km' && stops.find(stop => stop.kilometers.includes(nextKilometer)))
    || (!overview && stops.find(runStart))
    || (filter === 'starts' ? stops.find(stop => stop.starts.includes(selected + 1)) : stops.find(stop => stop.finishes.includes(selected + 1)))
    || stops.find(stop => stop.finishes.includes(selected + 1))
    || stops.find(stop => stop.starts.includes(selected + 1)) || stops[0];
  const finishKm = view === 'km' ? +(previewMax / 1000).toFixed(4) : null;
  const rank = stop => Number(stop.key === focused?.key) * 4
    + Number(stop.finishes.includes(selected + 1) || stop.starts.includes(selected + 1))
    + Number(stop.kilometers?.at(-1) === finishKm);
  // On a single run the draggable runner already marks the start.
  const rowStops = singleLap ? sessionMarkerStops([row], 'both', selected) : stops;
  const displayed = detailed ? rowStops.filter(stop => stop.kind !== 'start') : rowStops;
  const priority = [...displayed].sort((a, b) => rank(b) - rank(a));
  const visible = priority.slice(0, view === 'distance' ? 100 : 16);
  // Keep callouts clear of both curbs and the landmarks runners use to orient themselves.
  const trackMargin = Math.max(11, (TRACK_METERS.outerRadius - TRACK_METERS.radii[1]) * MAP_SCALE * scale + 3);
  const protectedAreas = TRACES[1].points.filter((_, index) => index % 9 === 0).map(item => {
    const mark = local(item);
    return { x: mark.x - trackMargin, y: mark.y - trackMargin, width: 2 * trackMargin, height: 2 * trackMargin };
  });
  const landmarks = [];
  const controls = [];
  for (const landmark of svg.parentElement.querySelectorAll('.map-top-label span, #expand-map, .north, #south-roof, #shelters use, #training-frames use')) {
    const rect = landmark.getBoundingClientRect();
    const box = { x: rect.left - bounds.left - 3, y: rect.top - bounds.top - 3, width: rect.width + 6, height: rect.height + 6 };
    landmarks.push(box);
    if (landmark.matches('.map-top-label span, #expand-map, .north')) {
      box.control = true;
      controls.push(box);
    }
  }
  protectedAreas.push(...landmarks);
  if (bounds.width >= 520) {
    const court = $('court-reference').getBoundingClientRect();
    protectedAreas.push({ x: court.left - bounds.left, y: court.top - bounds.top, width: court.width, height: court.height });
  }
  const references = renderStart({
    initial, before: point(start - .5), after: point(start + .5),
    scale, bounds, local, natural, time, protectedAreas,
  });
  const items = visible.map(stop => ({ ...stop, ...local(point(stop.station)), width: 18, height: 18 }));
  const markers = detailed ? items.map(item => ({ ...item, x: item.x - 9, y: item.y - 9 }))
    : layoutLabels(items, bounds.width, bounds.height, [...references, ...controls], [], true);
  const blockers = [...references, ...controls, ...markers,
    ...visible.map(stop => { const mark = local(point(stop.station)); return { x: mark.x - 4, y: mark.y - 4, width: 8, height: 8 }; })];
  const callouts = detailed ? visible : focused ? [focused] : [];
  const compact = bounds.width < 470;
  const labelItems = callouts.map(stop => {
    if (view === 'distance') {
      const content = checkpointLabel(stop, row, overview, validTime, session.length);
      const width = Math.max(86, textWidth(content.title, true) + 43, ...content.lines.map(line => textWidth(line) + 21));
      const height = content.lines.length ? (compact ? 48 : 52) + (content.lines.length - 1) * 15 : 36;
      return { ...stop, ...content, ...local(point(stop.station)), width, height, description: stopSummary(stop) };
    }
    const content = stop.kilometers ? kilometerLabel(nextKilometer, session.length, row.pace, validTime) : {
      title: stop.distance !== undefined ? 'Final · ' + formatMeters(stop.distance) + ' m' : formatMeters(relative(stop.station)) + ' m',
      lines: describeStop(stop),
    };
    return { ...stop, ...content, ...local(point(stop.station)),
      width: Math.max(128, textWidth(content.title, true) + 21, ...content.lines.map(line => textWidth(line) + 21)),
      height: 46 + Math.max(0, content.lines.length - 1) * 15 };
  });
  const labels = layoutLabels(labelItems, bounds.width, bounds.height, blockers, protectedAreas,
    false, detailed ? 8 : 53, [references[0], ...controls]);
  const leaders = [];
  $('stop-markers').innerHTML = markers.map(marker => {
    const mark = point(marker.station);
    const center = natural({ x: marker.x + 9, y: marker.y + 9 });
    const number = markerNumber(marker, selected + 1, session.length);
    const fontSize = Math.min(10, 14 / (number.length * .65));
    const title = marker.distance !== undefined ? 'Vuelta ' + number + ' de llegada. Final de ' + formatMeters(marker.distance) + ' metros'
      : marker.kilometers ? 'Kilómetro ' + marker.kilometers.join(', ') : stopSummary(marker);
    const displaced = Math.hypot(local(mark).x - marker.x - 9, local(mark).y - marker.y - 9) > 1;
    if (displaced) leaders.push('<path class="stop-leader" d="M' + mark.x + ',' + mark.y + 'L' + center.x + ',' + center.y + '"/><circle class="stop-dot" cx="' + mark.x + '" cy="' + mark.y + '" r="' + 2 / scale + '"/>');
    return '<g class="stop-marker' + (marker.kind === 'start' ? ' is-start' : '') + (marker.key === focused?.key ? ' active' : '') + '" data-kind="' + (marker.kind || 'finish') + '" style="--series-color:' + colorFor(marker) + '" data-point="' + marker.key + '" role="button" tabindex="0" aria-label="' + title + '">'
      + '<circle class="stop-hit" cx="' + center.x + '" cy="' + center.y + '" r="' + 14 / scale + '"/>'
      + '<circle class="stop-badge" cx="' + center.x + '" cy="' + center.y + '" r="' + (detailed ? 4.5 : 9) / scale + '"/>'
      + (detailed ? '' : '<text class="stop-badge-number" x="' + center.x + '" y="' + center.y + '" font-size="' + fontSize / scale + '" text-anchor="middle" dominant-baseline="central"'
      + (number.length > 2 ? ' textLength="' + 12 / scale + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + number + '</text>') + '</g>';
  }).join('');
  $('other-finishes').innerHTML = leaders.join('');
  $('shared-legend').hidden = detailed || !displayed.some(stop => markerNumber(stop, selected + 1, session.length).endsWith('+'));
  $('stop-labels').innerHTML = labels.map(label => {
    const mark = point(label.station);
    const box = natural(label);
    const { title, lines } = label;
    const text = [title, ...lines].join(' ');
    const isRun = view === 'distance';
    const icon = label.kind === 'start' ? 'runner-person' : 'finish-flag';
    const symbol = isRun ? '<use href="#' + icon + '" x="' + (box.x + 9 / scale) + '" y="' + (box.y + (lines.length ? 5 : 9) / scale)
      + '" width="' + 18 / scale + '" height="' + 18 / scale + '"/>' : '';
    const edge = {
      x: Math.max(label.x, Math.min(label.x + label.width, local(mark).x)),
      y: Math.max(label.y, Math.min(label.y + label.height, local(mark).y)),
    };
    const leader = labelLeader(local(mark), edge, references[0]).map(natural).map(p => 'L' + p.x + ',' + p.y).join('');
    return '<path class="stop-leader" style="--series-color:' + colorFor(label) + '" d="M' + mark.x + ',' + mark.y + leader + '"/>'
      + '<g class="stop-label active' + (label.kind === 'start' ? ' is-start' : '') + '" style="--series-color:' + colorFor(label) + '" data-point="' + label.key
      + '" role="button" tabindex="0" aria-label="' + text + '" aria-description="' + (label.description || '') + '">'
      + '<rect x="' + box.x + '" y="' + box.y + '" width="' + label.width / scale + '" height="' + label.height / scale + '" rx="' + 7 / scale + '"/>'
      + symbol + '<text x="' + (box.x + (isRun ? 32 : 10) / scale) + '" y="' + (box.y + (lines.length ? 19 : 23) / scale) + '" font-size="' + 13 / scale + '" class="stop-distance">' + title + '</text> '
      + lines.map((line, index) => '<text x="' + (box.x + 10 / scale) + '" y="' + (box.y + ((isRun && !compact ? 40 : 35) + index * 15) / scale)
        + '" font-size="' + 12 / scale + '" class="stop-description">' + line + '</text>').join(' ') + '</g>';
  }).join('');

  $('direction-arrows').innerHTML = [.1, .42, .76].map(portion => {
    const station = session.length * portion;
    const onWalk = walkPaths.some(lap => mod((station - lap.origin) * lap.walkDirection, session.length) <= lap.walkDistance);
    const here = local(point(station));
    const onMarker = [...references, ...markers, ...labels].some(box => here.x > box.x - 10 && here.x < box.x + box.width + 10 && here.y > box.y - 10 && here.y < box.y + box.height + 10);
    return onWalk || onMarker ? '' : arrow(station, plan.direction, 'direction-arrow');
  }).join('');
  $('reference-ticks').innerHTML = showTicks ? Array.from({ length: Math.floor((session.length - 1) / 50) }, (_, index) => {
    const offset = (index + 1) * 50;
    if (detailed && offset >= row.distance) return '';
    const station = mod(start + plan.direction * offset, session.length);
    const a = point(station);
    const before = point(station - 1);
    const after = point(station + 1);
    const dx = after.x - before.x; const dy = after.y - before.y;
    const norm = Math.hypot(dx, dy);
    let nx = -dy / norm; let ny = dx / norm;
    if (nx * (a.x - TRACK_SHAPE.centerX) + ny * (a.y - TRACK_SHAPE.centerY) < 0) { nx = -nx; ny = -ny; }
    const tag = { x: a.x + nx * 29 / scale, y: a.y + ny * 29 / scale };
    const tagLocal = local(tag);
    // For a short run each tick is crossed once. A multi-lap run has
    // several times at the same location, shown in the strip below.
    const pass = detailed && validTime && row.distance <= session.length ? formatTime(row.seconds * offset / row.distance) : '';
    const marginX = pass ? Math.max(21, pass.length * 3.6) : 20;
    const clear = tagLocal.y >= 20 && tagLocal.y <= bounds.height - (pass ? 24 : 10)
      && tagLocal.x >= marginX && tagLocal.x <= bounds.width - marginX
      && ![...labels, ...markers, ...references, ...landmarks].some(label => tagLocal.x > label.x - marginX && tagLocal.x < label.x + label.width + marginX && tagLocal.y > label.y - (pass ? 20 : 10) && tagLocal.y < label.y + label.height + 14)
      && !visible.some(stop => Math.hypot(local(point(stop.station)).x - tagLocal.x, local(point(stop.station)).y - tagLocal.y) < 38);
    return '<path class="reference-tick" d="M' + (a.x - nx * 6 / scale) + ',' + (a.y - ny * 6 / scale) + 'L' + (a.x + nx * 6 / scale) + ',' + (a.y + ny * 6 / scale) + '"/>'
      + (clear ? '<text class="reference-number" x="' + tag.x + '" y="' + tag.y + '" font-size="' + 11 / scale + '" text-anchor="middle">' + offset + ' m'
        + (pass ? '<tspan x="' + tag.x + '" dy="' + 14 / scale + '" fill="var(--start)" font-weight="700">' + pass + '</tspan>' : '') + '</text>' : '');
  }).join('') : '';
  $('physical-marks').innerHTML = anchors.filter(anchor => anchor.measured).map(anchor => {
    const mark = point(anchor.distance);
    return '<circle class="physical-mark" cx="' + mark.x + '" cy="' + mark.y + '" r="' + 3 / scale + '"/>';
  }).join('');
  const measured = anchors.filter(anchor => anchor.measured).length;
  $('calibration-status').textContent = measured
    ? measured + (measured === 1 ? ' referencia física en este carril.' : ' referencias físicas en este carril.') + ' Las posiciones entre referencias son interpoladas.'
    : 'La salida habitual está en la esquina superior izquierda, donde se unen la recta y la curva. Agrega marcas medidas en la pista para afinar las posiciones.';
  $('anchor-list').innerHTML = anchors.filter(anchor => anchor.measured).map(anchor => '<span>' + formatMeters(anchor.distance) + ' m</span>').join('');
  $('point-picker').innerHTML = '<option value="">Elige una marca de la pista</option>' + stops.map(stop => {
    if (view === 'distance') {
      const numbers = stop.kind === 'start' ? stop.starts : stop.finishes;
      const name = stop.kind === 'start' ? 'Salida' : 'Meta';
      const title = name + (numbers.length > 1 ? ' · Reps. ' : ' · Rep. ') + numbers.join(', ');
      return '<option value="' + stop.key + '">' + title + ' · ' + runLabel(stop).lines.join(' · ') + '</option>';
    }
    const name = stop.distance !== undefined ? 'Final de ' + formatMeters(stop.distance) + ' m' : stopSummary(stop);
    const extra = stop.kilometers || stop.distance !== undefined ? ' · ' + describeStop(stop).join(' · ') : '';
    return '<option value="' + stop.key + '">' + name + extra + '</option>';
  }).join('');
  $('point-picker').value = activePoint;
  $('point-density').hidden = displayed.length <= markers.length;
  $('point-density').textContent = 'Se muestran ' + markers.length + ' de ' + displayed.length + ' puntos. Elige cualquier marca en el selector para verla sin superponer etiquetas.';
  const active = stops.find(stop => stop.key === activePoint);
  $('point-detail').hidden = !active;
  if (active) {
    $('point-title').textContent = runStart(active) ? walkInstruction(row) + ' a pie y empieza a correr aquí'
      : view === 'distance' && active.kind === 'finish' ? [runDistanceText(row.distance), completedLaps(row)].filter(Boolean).join(' · ')
      : view === 'distance' ? trackMark(relative(active.station))
      : active.distance !== undefined ? 'Aquí completas ' + formatMeters(active.distance) + ' m'
      : active.kilometers ? 'Aquí completas ' + active.kilometers.join(', ') + ' km' : formatMeters(relative(active.station)) + ' m dentro de la vuelta desde tu salida';
    const descriptions = [describeTrackPoint(plan.lane, active.station, session.length, anchors) + '.'];
    if (view === 'distance' && active.kind === 'finish') {
      descriptions.push(finishCue(row.distance, session.length));
      if (validTime) descriptions.push('Tu cronómetro debe marcar ' + formatElapsed(row.seconds) + '.');
    }
    if (active.distance !== undefined) descriptions.push('Terminas en la vuelta ' + markerNumber(active, selected + 1, session.length) + '. Desde tu salida: ' + active.route + '.');
    if (active.kilometers?.length === 1 && validTime) descriptions.push('Tu cronómetro debe marcar ' + formatElapsed(active.travel * row.pace / 1000) + '.');
    if (active.kilometers?.length > 1) descriptions.push(...active.kilometers.map(kilometer => kilometer + ' km: ' + formatTrackDistance(kilometer * 1000, session.length) + (validTime ? ' en ' + formatElapsed(kilometer * row.pace) : '') + '.'));
    if (active.starts.length) descriptions.push(active.starts.length === 1 ? 'Aquí empieza la repetición ' + active.starts[0] + '.' : 'Aquí empiezan las repeticiones ' + active.starts.join(', ') + '.');
    if (active.finishes.length) descriptions.push(active.finishes.length === 1 ? 'Aquí termina la repetición ' + active.finishes[0] + '.' : 'Aquí terminan las repeticiones ' + active.finishes.join(', ') + '.');
    const samePoint = [...new Set([...active.starts, ...active.finishes])].filter(number => Math.abs(session.rows[number - 1].start - session.rows[number - 1].finish) < 1e-7);
    if (samePoint.length) {
      const example = session.rows[samePoint[0] - 1];
      descriptions.push('El recorrido de ' + formatMeters(example.distance) + ' m empieza y termina en este mismo punto.');
    }
    $('point-summary').textContent = descriptions.join(' ');
    const series = [...new Set([...active.starts, ...active.finishes])].sort((a, b) => a - b);
    $('point-series-field').hidden = series.length < 2;
    $('point-series-label').textContent = 'Abrir una repetición de este punto';
    $('point-series').innerHTML = '<option value="">Todas las repeticiones</option>' + series.map(number => '<option value="' + number + '">Repetición ' + number + (active.starts.includes(number) ? ' · empieza aquí' : '') + (active.finishes.includes(number) ? ' · termina aquí' : '') + '</option>').join('');
  }
  if (showPreview) renderPreviewPosition({ plan, session, calibration, distance: previewDistance, calculator: view === 'distance' });
  else $('map-title').textContent = view === 'distance'
    ? session.rows.length + (session.rows.length === 1 ? ' repetición de ' : ' repeticiones de ') + formatMeters(row.distance) + ' metros. Carrera de ' + formatMeters(session.workDistance) + ' metros. '
      + (overview ? 'Todas las repeticiones.' : 'Repetición ' + (selected + 1) + '. ' + (hasWalk ? walkInstruction(row) + ' a pie. ' : '') + trackMark(relative(row.start)) + '. Meta tras ' + runDistanceText(row.distance) + '. ' + finishCue(row.distance, session.length))
    : 'Series sobre la pista. Los metros se cuentan dentro de una vuelta desde tu salida. Serie seleccionada ' + (selected + 1) + '. Inicio ' + formatMeters(relative(row.start)) + ' metros. Final ' + formatMeters(relative(row.finish)) + ' metros.';
  return stops;
}
