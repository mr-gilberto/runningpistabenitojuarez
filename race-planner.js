import { computed, nextTick, reactive, ref, watch } from './vendor/vue.esm-browser.prod.js';
import { convert, danielsTraining, heartRate, predict } from './vendor/running-formulas/index.js';
import { methods, presetMark, racePresets, racePace, raceTime, raceValues } from './race-calculator.js?v=km-table';
import {
  clockInWords, fieldUses, guideTopics, markerTerms, pulseFormulas, pulsePercentages, searchGuide, trainingTerms, trainingUses, unitUses,
} from './race-guide.js?v=guia-practica';
import { popular, raceRows, tableOptions, tableViews } from './race-table.js';
import { paceFields, readField, stepPaceField } from './pace-calculator.js?v=pace-tabs';
import { loadRaceOptions, persistRaceOptions } from './persistence.js?v=km-input';

const labels = {
  recovery_jogs: 'Recuperación', easy_runs: 'Rodaje suave', long_runs: 'Fondo',
  'steady-state_runs': 'Ritmo sostenido', double: 'Doble umbral', tempo_runs: 'Tempo',
  tempo_intervals: 'Intervalos de tempo', cruise: 'Intervalos de crucero',
  speed: 'Velocidad', sprint: 'Sprint', marathon: 'Maratón', threshold: 'Umbral',
  interval: 'Intervalos', repetition: 'Repeticiones', CV: 'Velocidad crítica',
  vLT: 'Umbral de lactato', vVO2: 'VO₂ máx.',
};
const methodHelp = {
  mcmillan: 'McMillan estima cuánto tardarías en llegar y a qué ritmo podrías correr con calma.',
  daniels: 'Daniels te da una puntuación para comparar cómo te fue en carreras de distinta distancia.',
  riegel: 'Usa Riegel para comparar carreras. Para ver ritmos de entrenamiento, elige McMillan o Daniels.',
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
  components: { RaceInfo: { template: '#race-info', props: ['label'] } },
  props: ['form', 'edit', 'finish', 'adjustments', 'openPicker'],
  setup(props) {
    const options = localOptions();
    const values = computed(() => raceValues(props.form));
    const result = computed(() => {
      const { distance, time, target, error, targetError } = values.value;
      return error ? null : predict(props.form.method, distance, time, targetError ? distance : target, props.form.detailed);
    });
    const goal = computed(() => values.value.targetError ? null : result.value?.goal);
    const guide = ref(null);
    const guideTitle = ref(null);
    const topic = ref(null);
    const query = ref('');
    const matches = computed(() => searchGuide(query.value));
    async function openGuide(key, detail) {
      if (!guide.value.open) query.value = '';
      topic.value = detail ? { ...detail, related: key } : guideTopics[key] ?? null;
      await nextTick();
      if (!guide.value.open) guide.value.showModal();
      guide.value.scrollTop = 0;
      guideTitle.value.focus({ preventScroll: true });
    }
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
    function openMark(field) {
      const patch = value => ({ input: field.id, value });
      props.openPicker(field.id, field, {
        apply: value => props.edit(patch(value), 'step'),
        validate(value) {
          const next = raceValues({ ...props.form, ...patch(value) });
          return next.distanceError ? '' : next.inputError;
        },
      });
    }
    function openDistance(key) {
      const field = paceFields.find(item => item.id === 'distance');
      const target = key === 'target';
      props.openPicker('raceDistance', {
        label: target ? 'Meta' : 'Distancia', unit: field.unit, value: props.form[key],
        adjustments: props.adjustments(field.steps, () => true),
      }, {
        list: 'race-options',
        apply: value => props.edit({ [key]: value }, 'step'),
        validate(value) {
          const next = raceValues({ ...props.form, [key]: value });
          return target ? next.targetError : next.distanceError;
        },
      });
    }
    function adjust(id, delta) {
      const current = fields.value.find(field => field.id === id);
      const value = stepPaceField(id, current.value, delta);
      if (value !== null) props.edit({ input: id, value }, 'step');
    }
    const reference = computed(() => racePresets.find(item => item.km === values.value.distance));
    const usingAverage = computed(() => reference.value && values.value.time === readField('time', reference.value.time));
    function selectPreset(preset) {
      props.edit(presetMark(preset, props.form), 'preset');
    }
    function selectTarget(km) {
      props.edit({ target: String(km) }, 'preset');
    }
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
    function explainField(key) {
      const { distance, time, pace, target, error, targetError } = values.value;
      const mark = error || ('Recorrer ' + distance + ' km en ' + raceTime(time) + ' equivale a tardar aproximadamente ' + clockInWords(racePace(pace)) + ' por kilómetro.');
      const descriptions = {
        distance: ['Distancia', 'Los kilómetros de la carrera que usas como punto de partida. Si fueron 5,000 metros, escribe 5.', mark],
        target: ['Meta', 'La distancia para la que quieres estimar un tiempo. Al cambiarla conservas la marca original.',
          error || targetError || (goal.value?.time ? methods[props.form.method] + ' estima ' + clockInWords(raceTime(goal.value.time)) + ' para ' + target + ' km.' : 'El modelo no puede estimar esta meta.')],
        time: ['Tiempo', 'Es lo que tardaste de principio a fin. Si conoces el ritmo, multiplícalo por los kilómetros. A 6:00 min/km, 5 km toman 30:00.', mark],
        pace: ['Ritmo', 'Es el tiempo medio por kilómetro. Divide el tiempo total entre los kilómetros. Un ritmo de 5:30 significa 5 minutos y 30 segundos por kilómetro.', mark],
      };
      const [title, meaning, example] = descriptions[key];
      openGuide(key === 'time' || key === 'pace' ? 'pace' : 'start', {
        title, use: fieldUses[key],
        entries: [[usingAverage.value ? 'Ejemplo con el promedio' : 'En tu cálculo', example], ['Qué significa', meaning]],
      });
    }
    function explainUnit(key) {
      const reading = converted(key, conversions.value[key]);
      const description = {
        pace: 'Divide 60 entre la velocidad en km/h. Convierte la parte decimal de los minutos a segundos multiplicándola por 60.',
        kmh: 'Divide 60 entre los minutos por kilómetro. Por ejemplo, 6:00 min/km equivalen a 10 km/h.',
        mile: 'Una milla mide 1.609344 km. Multiplica los segundos por kilómetro por 1.609344 para obtener los segundos por milla.',
        mph: 'Divide los kilómetros por hora entre 1.609344 para obtener las millas que recorrerías en una hora.',
      };
      openGuide('units', {
        title: unitNames[key] + ' (' + units[key] + ')', use: unitUses[key],
        entries: [['Tu conversión', reading + ' ' + units[key] + ' equivale a ' + (key === 'pace'
          ? converted('kmh', conversions.value.kmh) + ' km/h.' : racePace(conversions.value.pace) + ' min/km.')],
          ['Cómo se calcula', description[key]]],
      });
    }
    function explainRace(row) {
      const { distance, time } = values.value;
      const name = methods[props.form.method];
      const explanation = row.distance === distance
        ? 'Esta fila reproduce tu marca de partida.'
        : name + ' usa la marca de ' + raceTime(time) + ' en ' + distance + ' km para estimar otra carrera.';
      const use = !row.time ? 'Prueba otro método para consultar esta distancia.'
        : row.distance === distance ? 'Esta es la referencia para las demás filas. Si tienes un tiempo reciente, escríbelo en Tu marca para personalizar toda la tabla.'
        : usingAverage.value ? 'Esta predicción parte del promedio de otros corredores. Cambia el tiempo en Tu marca por el de tu última carrera para obtener una referencia personal.'
        : 'Si quieres terminar en ' + raceTime(row.time) + ', compara el ritmo medio de tu reloj con ' + showPace(row.pace) + ' ' + paceUnit.value + '. El terreno y el clima pueden cambiar tu tiempo.';
      openGuide('methods', {
        title: 'Carrera de ' + row.distance + ' km', use,
        target: row.time && row.distance !== distance && row.distance !== values.value.target ? row.distance : null,
        entries: [
          ['Tiempo total', row.time ? explanation + ' Para ' + row.distance + ' km, ' + raceTime(row.time) + ' significa ' + clockInWords(raceTime(row.time)) + '.' : 'La estimación queda fuera del rango del modelo. Prueba Equivalencias de 5 km.'],
          ['Ritmo medio', row.time ? 'Divide ' + raceTime(row.time) + ' entre ' + row.distance + ' km. El promedio es ' + racePace(row.pace) + ' min/km.' + (options.imperial ? ' Equivale a ' + showPace(row.pace) + ' min/mi.' : '') : 'Sin tiempo estimado tampoco se puede calcular el ritmo.'],
        ],
      });
    }
    function explainTraining(key, bounds) {
      const marker = markerTerms[key];
      const daniels = props.form.method === 'daniels';
      const manualScore = daniels && options.score;
      const fromAverage = usingAverage.value && !manualScore;
      const base = props.form.detailed ? 'el tiempo ajustado a la distancia más cercana del modelo'
        : values.value.distance === 5 ? 'el tiempo que ves en Tu marca' : 'el tiempo estimado para 5 km';
      const source = daniels
        ? 'Daniels usa el VDOT de ' + (options.score || result.value?.score.toFixed(1)) + ' para estimar el ritmo de esta sesión.'
        : 'La app toma ' + base + ' y aplica la fórmula de McMillan para este tipo de esfuerzo.';
      const reading = !bounds ? 'Con estos datos la app no puede calcular el ritmo.'
        : bounds.length === 1 ? 'A este ritmo tardarías ' + clockInWords(showPace(bounds[0])) + ' en recorrer ' + (options.imperial ? 'una milla.' : 'un kilómetro.')
        : 'Si tardas ' + clockInWords(showPace((bounds[0] + bounds[1]) / 2)) + ' en recorrer ' + (options.imperial ? 'una milla' : 'un kilómetro') +
          ', estás entre los dos ritmos de la fila (' + range(bounds) + ' ' + paceUnit.value + ').';
      openGuide(marker ? 'markers' : 'training', {
        title: labels[key] + (marker ? ' (' + key + ')' : ''), use: trainingUses[key],
        entries: [
          [fromAverage ? 'Ejemplo con el promedio' : 'Cómo leer tu resultado', reading],
          ['Qué significa', marker || trainingTerms[key]],
          ['Cómo se calcula', source + (marker ? ' Es una aproximación sin mediciones de laboratorio.' : '')],
        ],
      });
    }
    function explainInterval(name, type, km) {
      const bounds = interval(type, km);
      openGuide('intervals', {
        title: name + ' · ' + km * 1000 + ' m',
        use: 'Inicia el cronómetro al salir y detenlo cuando completes ' + km * 1000 + ' metros. Si repites el recorrido, compara ambos tiempos para saber si mantuviste el paso.',
        entries: [
          [usingAverage.value ? 'Ejemplo con el promedio' : 'Tiempo de un tramo', bounds
            ? 'El primer tiempo, ' + raceTime(bounds[0] * km) + ', se lee ' + clockInWords(raceTime(bounds[0] * km)) + '. El segundo, ' + raceTime(bounds[1] * km) + ', corresponde al paso más lento.'
            : 'Con estos datos la app no puede estimar el tiempo del tramo.'],
          ['Qué significa', trainingTerms[type === 'stamina' ? 'cruise' : type]],
          ['Cómo se calcula', bounds
            ? 'Toma el paso más rápido de la fila, unos ' + racePace(bounds[0]) + ' min/km. Multiplica el tiempo por ' + km + ' km y obtienes aproximadamente ' + raceTime(bounds[0] * km) + '. Haz lo mismo con el paso más lento.'
            : 'La app multiplica el tiempo por kilómetro por la longitud del tramo en kilómetros.'],
        ],
      });
    }
    function explainZone(key, zone) {
      const [max, reserve] = pulsePercentages[key];
      openGuide('heart', {
        title: 'Pulso · ' + labels[key],
        use: 'Por ejemplo, si tu reloj muestra ' + Math.round((zone.max[0] + zone.max[1]) / 2) + ' latidos por minuto, esa cifra cae dentro del intervalo de la columna Máxima. Si tu reloj usa el pulso de reserva, consulta la otra columna.',
        entries: [
          ['Tipo de sesión', trainingTerms[key]],
          ['Máxima · ' + zone.max.join('–') + ' lpm', 'Se toma el ' + max + ' % del pulso máximo de ' + heart.value.max + ' latidos por minuto.'],
          ['Reserva · ' + zone.reserve.join('–') + ' lpm', 'Tu reserva es la diferencia entre la máxima y el reposo (' + (heart.value.max - options.rest) + ' lpm). Se toma el ' + reserve + ' % de esa reserva y se suman los ' + options.rest + ' lpm de reposo.'],
        ],
      });
    }
    function explainFormula(key, bpm) {
      openGuide('heart', {
        title: 'Fórmula de ' + key,
        use: 'Si la máxima de tu reloj difiere de la app, revisa qué fórmula utiliza. Esta fila te permite comparar las dos estimaciones. Puedes dejar que la app calcule el promedio.',
        entries: [
          ['Cómo se calcula', pulseFormulas[key] + '. Con ' + options.age + ' años, da aproximadamente ' + Math.round(bpm) + ' latidos por minuto.'],
          ['Cómo se usa', 'La app promedia ocho fórmulas antes de redondear. Si escribes tu máxima, usa ese valor para las zonas.'],
        ],
      });
    }
    return { explainField, explainUnit, explainRace, explainTraining, explainInterval, explainZone, explainFormula,
      guide, guideTitle, topic, query, matches, openGuide, racePace, methods, methodHelp, labels, trainingTerms, guideTopics, unitNames, eventNames, popular, tableViews, options, values, result, goal, rows, pin, fields, adjust,
      openMark, openDistance, racePresets, reference, usingAverage, selectPreset, selectTarget, training, groups, intervals, interval,
      heart, conversions, converted, conversionInput, units, raceTime, showPace, paceUnit, range };
  },
};
