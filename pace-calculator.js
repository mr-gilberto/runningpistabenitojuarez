// Durations and pace are in seconds. The distance is always in kilometers.
export const paceFields = [
  { id: 'distance', label: 'Distancia', unit: 'km', example: '5', hint: '0.4 km equivalen a 400 m.',
    steps: [{ amount: 0.1, label: '100 m' }, { amount: 1, label: '1 km' }] },
  { id: 'pace', label: 'Pace', unit: 'min/km', example: '5:00', hint: 'Escribe 500 para 5:00 min/km.',
    steps: [{ amount: 1, label: '1 s' }, { amount: 10, label: '10 s' }] },
  { id: 'time', label: 'Tiempo', unit: 'h:mm:ss', example: '25:00', hint: 'Usa 25:00, 2500 o 1:30:00.',
    steps: [{ amount: 1, label: '1 s' }, { amount: 60, label: '1 min' }] },
];

// When the runner edits the result, keep the most recent input. On the
// first edit keep the distance, or the pace if the distance itself changes.
export function nextPaceMode(form, edited, previous) {
  if (edited !== form.mode) return form.mode;
  const inputs = paceFields.filter(field => field.id !== edited);
  const incomplete = inputs.find(field => paceFieldError(field.id, form[field.id]));
  if (incomplete) return incomplete.id;
  const keep = previous ?? (edited === 'distance' ? 'pace' : 'distance');
  return inputs.find(field => field.id !== keep).id;
}

function readClock(text, hours) {
  // Phone keyboards may have no colon. Read the final two digits as seconds.
  if (/^\d{1,2}$/.test(text)) text += ':00';
  else if (/^\d{3,6}$/.test(text)) {
    const digits = text.padStart(4, '0');
    const hh = digits.slice(0, -4);
    text = (hh && hours ? hh + ':' : hh) + digits.slice(-4, -2) + ':' + digits.slice(-2);
  }
  if (!text.includes(':')) text = text.replace(/[.,]/, ':');
  if (text.endsWith(':')) text += '00';
  const parts = /^(?:(\d{1,6}):)?(\d{1,6}):([0-5]\d(?:[.,]\d{1,3})?)$/.exec(text);
  if (!parts || (parts[1] && (!hours || +parts[2] >= 60))) return NaN;
  return +(parts[1] || 0) * 3600 + Number(parts[2]) * 60 + Number(parts[3].replace(',', '.'));
}

function readField(id, raw) {
  const text = String(raw ?? '').trim();
  if (id !== 'distance') return readClock(text, id === 'time');
  return /^(?:\d{1,5}(?:[.,]\d{0,4})?|[.,]\d{1,4})$/.test(text) ? Number(text.replace(',', '.')) : NaN;
}

export function stepPaceField(id, raw, change) {
  const current = readField(id, raw);
  const next = (id === 'distance' ? current : Math.round(current)) + change;
  if (!(next > 0)) return null;
  const text = id === 'distance' ? String(+next.toFixed(4)) : paceClock(next, id === 'time');
  return readField(id, text) > 0 ? text : null;
}

// Keep the exact entry for links and for solving another field with the same inputs.
export function paceResult(entry) {
  if (!entry) return '';
  const { mode } = entry;
  if (mode === 'distance') return entry.distance;
  const seconds = readField(mode, entry[mode]);
  return paceClock(seconds < 1 ? seconds : Math.round(seconds), mode === 'time');
}

export function paceClock(seconds, hours = false) {
  const ms = Math.round(seconds * 1000);
  const whole = Math.floor(ms / 1000);
  const h = hours ? Math.floor(whole / 3600) : 0;
  const minutes = Math.floor(whole / 60) - h * 60;
  const start = h ? h + ':' + String(minutes).padStart(2, '0') : minutes;
  const fraction = String(ms % 1000).padStart(3, '0').replace(/0+$/, '');
  return start + ':' + String(whole % 60).padStart(2, '0') + (fraction ? '.' + fraction : '');
}

export function calculatePace(form) {
  const mode = form?.mode;
  if (!paceFields.some(field => field.id === mode)) return null;
  const values = {};
  for (const field of paceFields) {
    if (field.id === mode) continue;
    const value = readField(field.id, form[field.id]);
    if (!(value > 0)) return null;
    values[field.id] = value;
  }
  if (mode === 'distance') values.distance = values.time / values.pace;
  if (mode === 'time') values.time = values.distance * values.pace;
  if (mode === 'pace') values.pace = values.time / values.distance;
  const { distance, time, pace } = values;
  const entry = {
    view: 'pace', mode, distance: String(+distance.toFixed(4)),
    time: paceClock(time, true), pace: paceClock(pace),
  };
  return { entry, distance, time, pace };
}

export function paceFieldError(id, raw) {
  if (readField(id, raw) > 0) return '';
  if (id === 'distance') return 'Escribe una distancia mayor que cero en km, por ejemplo 2.5.';
  if (id === 'time') return 'Escribe un tiempo mayor que cero, como 25:00 o 1:30:00.';
  return 'Escribe un pace mayor que cero, como 5:30.';
}
