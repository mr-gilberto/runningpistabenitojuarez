import { computed, reactive, ref, watch } from './vendor/vue.esm-browser.prod.js';
import { convert, danielsTraining, heartRate, predict } from './vendor/running-formulas/index.js';
import { methods, presetMark, racePresets, racePace, raceTime, raceValues } from './race-calculator.js?v=km-table';
import { popular, raceRows, tableOptions, tableViews } from './race-table.js';
import { paceFields, readField, stepPaceField } from './pace-calculator.js?v=pace-tabs';
import { loadRaceOptions, persistRaceOptions } from './persistence.js?v=times';
import { pickerColumns, pickerValue, wheelText } from './value-picker.js?v=mouse';

const labels = {
  recovery_jogs: 'Recuperación', easy_runs: 'Rodaje suave', long_runs: 'Fondo',
  'steady-state_runs': 'Ritmo sostenido', double: 'Doble umbral', tempo_runs: 'Tempo',
  tempo_intervals: 'Intervalos de tempo', cruise: 'Intervalos de crucero',
  speed: 'Velocidad', sprint: 'Sprint', marathon: 'Maratón', threshold: 'Umbral',
  interval: 'Intervalos', repetition: 'Repeticiones', CV: 'Velocidad crítica',
  vLT: 'Umbral de lactato', vVO2: 'VO₂ máx.',
};
const methodHelp = {
  mcmillan: 'McMillan estima tus tiempos en otras distancias y te da ritmos para entrenar.',
  daniels: 'Daniels usa tu resultado para calcular un índice de rendimiento llamado VDOT y estimar tus ritmos.',
  riegel: 'Riegel estima cuánto cambia tu tiempo al correr otra distancia. Solo muestra tiempos de carrera.',
};
const definitions = {
  CV: 'Ritmo que separa un esfuerzo fuerte y sostenible de otro que te fatiga más rápido.',
  vLT: 'Ritmo a partir del cual el lactato empieza a acumularse más rápido en la sangre.',
  vVO2: 'Ritmo al que tu cuerpo alcanza su consumo máximo de oxígeno.',
  recovery_jogs: 'Trote muy suave después de un esfuerzo.',
  easy_runs: 'Carrera cómoda que te permite conversar.',
  long_runs: 'Carrera larga para practicar cómo sostener el esfuerzo.',
  'steady-state_runs': 'Paso constante, algo más rápido que un trote cómodo.',
  double: 'Dos sesiones de umbral en un día. Es una práctica avanzada.',
  tempo_runs: 'Tramo continuo a un paso exigente pero controlado.',
  tempo_intervals: 'Tramos de tempo con descansos cortos.',
  cruise: 'Tramos a un ritmo cercano al umbral, con pausas breves.',
  marathon: 'Paso estimado para completar los 42.195 km.',
  threshold: 'Esfuerzo exigente y estable que puedes sostener durante un tramo prolongado.',
  interval: 'Tramos intensos con pausas para recuperar el aliento.',
  repetition: 'Tramos cortos y rápidos con recuperación amplia.',
  speed: 'Tramos rápidos con una pausa entre cada uno.',
  sprint: 'Esfuerzos muy cortos a gran velocidad.',
};
const unitNames = { pace: 'Minutos por kilómetro', kmh: 'Kilómetros por hora', mile: 'Minutos por milla', mph: 'Millas por hora' };
const groups = [
  ['Resistencia', 'endurance', ['recovery_jogs', 'easy_runs', 'long_runs']],
  ['Ritmos sostenidos', 'stamina', ['steady-state_runs', 'double', 'tempo_runs', 'tempo_intervals', 'cruise']],
];
const intervals = [
  ['Crucero', 'stamina', [0.4, 0.6, 0.8, 1, 1.2]],
  ['Velocidad', 'speed', [0.4, 0.6, 0.8, 1, 1.2, 1.6]],
  ['Sprint', 'sprint', [0.1, 0.2, 0.3, 0.4, 0.6]],
];
const eventNames = Object.fromEntries(racePresets.filter(item => item.name).map(item => [item.km, item.name]));
const units = { pace: 'min/km', kmh: 'km/h', mile: 'min/mi', mph: 'mph' };

function decimal(text) {
  return /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : NaN;
}

function localOptions() {
  const saved = loadRaceOptions(window);
  const options = reactive({
    ...tableOptions(saved),
    profile: saved?.profile === 'speedster' ? 'speedster' : 'endurance_monster',
    age: '', rest: '', max: '', unit: 'pace', amount: '', score: '', imperial: saved?.imperial === true,
  });
  for (const key of ['age', 'rest', 'max', 'amount', 'score']) {
    if (typeof saved?.[key] === 'string') options[key] = saved[key].slice(0, 12);
  }
  if (typeof saved?.unit === 'string' && Object.hasOwn(units, saved.unit)) options.unit = saved.unit;
  options.sourceUnit = typeof saved?.sourceUnit === 'string' && Object.hasOwn(units, saved.sourceUnit) ? saved.sourceUnit : options.unit;
  watch(options, () => persistRaceOptions(window, options));
  return options;
}

export default {
  template: '#race-tool',
  props: ['form', 'edit', 'finish', 'adjustments'],
  setup(props) {
    const options = localOptions();
    const values = computed(() => raceValues(props.form));
    const result = computed(() => {
      const { distance, time, target, error, targetError } = values.value;
      return error ? null : predict(props.form.method, distance, time, targetError ? distance : target, props.form.detailed);
    });
    const goal = computed(() => values.value.targetError ? null : result.value?.goal);
    const rows = computed(() => raceRows(result.value, values.value, props.form.method, props.form.detailed, options));
    function pin(km) {
      if (options.pins.includes(km)) options.pins = options.pins.filter(n => n !== km);
      else options.pins.push(km);
    }
    const fields = computed(() => ['time', 'pace'].map(id => {
      const field = paceFields.find(item => item.id === id);
      const text = id === 'time' ? raceTime(values.value.time) : racePace(values.value.pace);
      const value = props.form.input === id ? props.form.value : text === '—' ? '' : text;
      return {
        ...field, value, label: id === 'time' ? 'Tiempo' : 'Ritmo',
        unit: id === 'time' ? (value.split(':').length < 3 ? 'min:seg' : 'h:min:seg') : field.unit,
        adjustments: props.adjustments(field.steps, delta => stepPaceField(id, value, delta) !== null),
      };
    }));
    const wheel = ref('');
    const columns = ref([]);
    function toggleWheel(field) {
      wheel.value = wheel.value === field.id ? '' : field.id;
      columns.value = pickerColumns(field.id, pickerValue(field.id, field.value));
    }
    function pick(column, number) {
      column.part = number;
      props.edit({ input: wheel.value, value: wheelText(wheel.value, columns.value) }, 'step');
    }
    function adjust(id, delta) {
      const current = fields.value.find(field => field.id === id);
      const value = stepPaceField(id, current.value, delta);
      if (value !== null) props.edit({ input: id, value }, 'step');
    }
    const reference = computed(() => racePresets.find(item => item.km === values.value.distance));
    const usingAverage = computed(() => reference.value && values.value.time === readField('time', reference.value.time));
    function selectPreset(preset) {
      wheel.value = '';
      props.edit(presetMark(preset, props.form), 'preset');
    }
    function selectTarget(km) {
      wheel.value = '';
      props.edit({ target: String(km) }, 'preset');
    }
    watch(() => props.form.distance, () => { wheel.value = ''; });
    watch(() => props.form.value, () => {
      if (wheel.value && props.form.input !== wheel.value) wheel.value = '';
    });
    const training = computed(() => {
      if (props.form.method !== 'daniels' || !options.score) return result.value?.training ?? {};
      const score = decimal(options.score);
      return score > 0 && score <= 100 ? danielsTraining(score) : {};
    });
    const paceUnit = computed(() => options.imperial ? units.mile : units.pace);
    const showPace = n => racePace(options.imperial ? n * 1.609344 : n);
    const range = (bounds, km) => bounds?.map(n => km ? raceTime(n * km) : showPace(n)).join(' – ') ?? '—';
    function interval(type, km) {
      const runner = type === 'stamina' ? 'cruise' : options.profile;
      return training.value[[type, runner, km * 1000].join('/')];
    }
    const whole = text => /^\d{1,3}$/.test(text) ? Number(text) : NaN;
    const heart = computed(() => heartRate(whole(options.age), whole(options.rest), options.max ? whole(options.max) : undefined));
    const conversions = computed(() => {
      const { sourceUnit, amount } = options;
      if (!amount) return result.value && convert('pace', values.value.pace);
      const value = ['pace', 'mile'].includes(sourceUnit) ? readField('pace', amount) : decimal(amount);
      return convert(sourceUnit, value);
    });
    const converted = (unit, n) => ['pace', 'mile'].includes(unit) ? racePace(n) : String(+n.toFixed(3));
    // Changing units alone must never turn a rounded display into a new input.
    const conversionInput = computed({
      get() {
        if (!options.amount || options.sourceUnit === options.unit || !conversions.value) return options.amount;
        return converted(options.unit, conversions.value[options.unit]);
      },
      set(value) {
        options.sourceUnit = options.unit;
        options.amount = value;
      },
    });
    return { methods, methodHelp, labels, definitions, unitNames, eventNames, popular, tableViews, options, values, result, goal, rows, pin, fields, adjust,
      wheel, columns, toggleWheel, pick, racePresets, reference, usingAverage, selectPreset, selectTarget, training, groups, intervals, interval,
      heart, conversions, converted, conversionInput, units, raceTime, showPace, paceUnit, range };
  },
};
