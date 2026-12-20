import { computed, nextTick, onMounted, ref, watch } from './vendor/vue.esm-browser.prod.js';
import { LAP_LENGTHS, formatMeters } from './core.js';
import { formatElapsed } from './map-presentation.js?v=km-input';
import { seriesPresets } from './distance-groups.js';
import { useRowSelection } from './table-selection.js';
import { fieldError, fieldPatch, nextFieldValue, tableFields } from './table-fields.js';
import { defaultLimit, extraTables, goalSchedule, laneNames, longestSeries, mainTables, maxPace, minPace, queries, referenceGrid, selectedValue, seriesGrid, tableAnswer, tableQuery, tableRange } from './track-tables.js';

function presetLabel(field, n) {
  if (field.kind === 'meters' && n === 1000) return '1 km';
  if (['time', 'pace', 'laps'].includes(field.kind)) return n;
  return n + ' ' + field.unit;
}

const ReferenceFields = {
  template: '#reference-fields',
  props: ['fields', 'adjust'],
  emits: ['edit', 'finish', 'wheels'],
  methods: { presetLabel },
};

export default {
  components: { ReferenceFields },
  template: '#reference-tables',
  props: ['config', 'trainingPace', 'trainingDistance', 'adjustments', 'openPicker'],
  emits: ['change', 'apply'],
  setup(props, { emit }) {
    const scroll = ref(null);
    const comparing = ref(false);
    const more = ref(false);
    let intervalSettings;
    const draft = ref(null);
    const kind = computed(() => props.config.kind);
    const query = computed(() => tableQuery(props.config));
    const section = computed(() => mainTables.find(table => table.modes.includes(query.value))?.id);
    const paceView = computed(() => kind.value === 'clock' ? 'pace' : query.value.id);
    let lastPace;
    let lastStep;
    let lastSpacing;
    let beforeClock;
    const schedule = computed(() => kind.value === 'goal' ? goalSchedule(props.config) : null);
    const seriesList = computed(() => kind.value === 'series' && !props.config.compare);
    const distances = computed(() => seriesPresets(LAP_LENGTHS[props.config.lane]));
    const grid = computed(() => seriesList.value ? seriesGrid(props.config) : referenceGrid(props.config));
    const selected = computed(() => selectedValue(props.config));
    const fields = computed(() => tableFields(props.config).map(source => {
      const field = { ...source };
      if (draft.value?.id === field.id) field.value = draft.value.text;
      field.error = fieldPatch(props.config, field, field.value) ? '' : fieldError(props.config, field);
      field.adjustments = props.adjustments(field.steps, change => nextFieldValue(props.config, field, change) !== null);
      return field;
    }));
    const primary = computed(() => fields.value.filter(field => !field.optional && !field.secondary));
    const secondary = computed(() => fields.value.filter(field => field.secondary));
    const optional = computed(() => fields.value.filter(field => field.optional));
    const adjustmentLabel = computed(() => ({
      intervals: 'Buscar una distancia exacta', pace: 'Ajustar segundos entre filas', compare: 'Ajustar filas y columnas',
    })[query.value.id]);
    function toggleOptions() {
      if (optional.value.some(field => field.id === draft.value?.id)) draft.value = null;
      more.value = !more.value;
    }
    const invalid = computed(() => fields.value.some(f => f.error));
    function update(patch) {
      draft.value = null;
      emit('change', { ...props.config, ...patch });
    }
    function showDistances(usePresets) {
      const { limit, at, group } = props.config;
      if (usePresets === !!group) return;
      if (usePresets) {
        update({ group: 'Todas', at: at ?? limit });
      } else {
        update({ group: undefined, step: intervalSettings?.step, limit: Math.max(intervalSettings?.limit ?? defaultLimit, at) });
      }
    }
    function selectQuery(value) {
      if (value === query.value.id) return;
      const choice = queries.find(item => item.id === value);
      const id = choice.kind ?? choice.id;
      const previous = props.config;
      if (query.value.id === 'intervals') intervalSettings = { step: previous.step, limit: previous.limit };
      if (previous.kind === 'pace' || previous.kind === 'series') lastStep = previous.step;
      if (previous.compare) lastSpacing = previous.spacing;
      if (id === previous.kind) {
        if (id === 'distance') showDistances(value === 'distance');
        if (id === 'series') update({ compare: value === 'compare', start: activeCell.value?.input.distance ?? previous.start });
        return;
      }
      const { lane } = previous;
      const length = LAP_LENGTHS[lane];
      const input = activeCell.value?.input;
      const meters = input?.distance ?? input?.meters ?? input?.laps * length;
      const training = props.trainingDistance <= longestSeries ? props.trainingDistance : 400;
      const start = Math.round(meters || training);
      const goal = start >= 100 ? start / 1000 : 1;
      // Switching the input back without editing a rounded lap must not change the runner's pace.
      const unchangedLap = previous.kind === 'clock' && beforeClock?.lane === lane && beforeClock.at === previous.at;
      if (input?.pace) lastPace = unchangedLap ? beforeClock.pace : Math.round(input.pace);
      const current = lastPace ?? Math.round(props.trainingPace);
      const pace = current >= minPace && current <= maxPace ? current : 360;
      const [fast, slow] = tableRange({ kind: 'clock' });
      const at = {
        clock: Math.max(fast, Math.min(slow, Math.round(pace * length / 1000))),
        goal: Math.round(goal * pace), pace, series: pace, laps: 1, duration: 10, distance: start,
      }[id];
      beforeClock = id === 'clock' ? { lane, pace, at } : null;
      draft.value = null;
      emit('change', { kind: id, lane, goal, pace, start, at, limit: Math.max(defaultLimit, start),
        step: id === 'distance' ? undefined : lastStep, spacing: lastSpacing,
        group: value === 'distance' ? 'Todas' : undefined, compare: value === 'compare' });
    }

    // Keep incomplete text local until it represents a valid configuration.
    let typing = false;
    function edit(field, value, inline = false) {
      const text = String(value);
      const patch = fieldPatch(props.config, field, text);
      draft.value = inline ? { id: field.id, text } : null;
      if (!patch) return;
      typing = inline;
      emit('change', { ...props.config, ...patch });
      nextTick(() => { typing = false; });
    }
    function finish() {
      if (!invalid.value) draft.value = null;
    }
    function adjust(id, change) {
      const field = fields.value.find(f => f.id === id);
      const next = nextFieldValue(props.config, field, change);
      if (next !== null) edit(field, next);
    }
    function wheels(field) {
      const saved = tableFields(props.config).find(f => f.id === field.id);
      const current = field.value && !field.error ? field : { ...field, value: saved.value || saved.example, applyUnchanged: true };
      props.openPicker(field.kind, current, {
        wheelsFirst: true,
        validate: text => fieldPatch(props.config, field, text) ? '' : fieldError(props.config, field),
        apply: text => edit(field, text),
      });
    }
    const splitIndex = ref(-1);
    const column = ref(0);
    const splitSelection = useRowSelection(index => { splitIndex.value = index; });
    const gridSelection = useRowSelection(selectRow);
    const highlightedSplit = computed(() => splitSelection.preview.value ?? splitIndex.value);
    const highlighted = computed(() => grid.value.rows[gridSelection.preview.value]?.n ?? selected.value);
    const activeColumn = computed(() => grid.value.headers[1][2] !== undefined ? props.config.lane : column.value);
    const activeRow = computed(() => grid.value.rows.find(row => row.n === selected.value));
    const activeCell = computed(() => activeRow.value?.cells[activeColumn.value]);
    const answer = computed(() => tableAnswer(props.config, activeCell.value?.input));
    let selecting = false;

    function selectRow(index, cellIndex) {
      const row = grid.value.rows[index];
      if (!row || invalid.value) return;
      const i = cellIndex < 0 ? activeColumn.value : cellIndex;
      const cell = row.cells[i];
      if (!cell) return;
      column.value = i;
      selecting = true;
      const patch = seriesList.value ? { start: row.n } : { at: row.n };
      update({ ...patch, lane: cell.input.lane });
      nextTick(() => {
        selecting = false;
        const button = scroll.value?.querySelector('.requested')?.cells[i + 1]?.querySelector('button');
        if (button) {
          setTabStop(button);
          button.focus({ preventScroll: true });
        }
      });
    }
    function applySelection() {
      if (!activeCell.value || invalid.value) return;
      const { input } = activeCell.value;
      emit('apply', input, seriesList.value ? input.pace : selected.value);
    }
    function moveSplit(event) {
      const last = schedule.value.rows.length - 1;
      const index = splitIndex.value;
      const keys = { ArrowUp: Math.max(0, index - 1), ArrowDown: Math.min(last, index + 1), Home: 0, End: last };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      splitIndex.value = keys[event.key];
      event.currentTarget.querySelector('tbody').rows[splitIndex.value].scrollIntoView({ block: 'nearest' });
    }
    function setTabStop(button) {
      const previous = scroll.value.querySelector('button[tabindex="0"]');
      if (previous) previous.tabIndex = -1;
      button.tabIndex = 0;
    }
    function locate() {
      const box = scroll.value;
      if (!box) return;
      const row = box.querySelector('.requested');
      const target = row ?? box.querySelector('tbody tr');
      setTabStop(target.querySelector('.chosen button') ?? target.querySelector('button'));
      box.scrollTop = row && row.offsetTop + row.offsetHeight > box.clientHeight
        ? row.offsetTop - (box.clientHeight - row.offsetHeight) / 2 : 0;
    }
    // One tab stop for the results, even with one row per second.
    function moveFocus(event) {
      const button = event.target.closest('td button');
      if (!button || event.altKey || event.ctrlKey || event.metaKey) return;
      const cell = button.parentElement;
      const row = cell.parentElement;
      const rows = row.parentElement.rows;
      let y = row.sectionRowIndex;
      let x = cell.cellIndex;
      switch (event.key) {
        case 'ArrowDown': y++; break;
        case 'ArrowUp': y--; break;
        case 'ArrowLeft': x--; break;
        case 'ArrowRight': x++; break;
        case 'Home': y = 0; break;
        case 'End': y = rows.length - 1; break;
        default: return;
      }
      event.preventDefault();
      const next = rows[y]?.cells[x]?.querySelector('button');
      if (!next) return;
      selectRow(y, x - 1);
      next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    onMounted(locate);
    watch(() => props.config, (current, old) => {
      if (!typing) draft.value = null;
      if (current.goal !== old.goal || current.lane !== old.lane || current.kind !== old.kind) splitIndex.value = -1;
      if (selecting) return;
      if (current.kind !== old.kind || current.compare !== old.compare || current.start !== old.start ||
          current.spacing !== old.spacing) column.value = 0;
      if (current.kind !== old.kind || current.group !== old.group || current.compare !== old.compare) {
        comparing.value = false;
        more.value = false;
      }
      if (current.kind !== old.kind || current.at !== old.at || current.step !== old.step ||
          current.start !== old.start || current.group !== old.group || current.compare !== old.compare ||
          current.limit !== old.limit || current.goal !== old.goal) locate();
      else if (current.lane !== old.lane) {
        const row = scroll.value.querySelector('button[tabindex="0"]')?.closest('tr');
        const chosen = row?.querySelector('.chosen button');
        if (chosen) setTabStop(chosen);
      }
    }, { flush: 'post' });
    function toggleComparison() {
      comparing.value = !comparing.value;
      if (comparing.value) nextTick(locate);
    }
    return { mainTables, extraTables, section, paceView, schedule, comparing, more, toggleComparison, seriesList, distances, selected,
      primary, secondary, optional, adjustmentLabel, toggleOptions, fieldEvents: { edit, finish, wheels }, adjust, invalid,
      answer, applySelection, activeCell, activeColumn, highlighted, highlightedSplit, moveSplit,
      gridEvents: gridSelection.events, splitEvents: splitSelection.events, formatElapsed, formatMeters,
      laneNames, lanes: LAP_LENGTHS, scroll, kind, query, grid, moveFocus, selectQuery, update };
  },
};
