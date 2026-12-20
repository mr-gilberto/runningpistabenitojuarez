export const markerTerms = {
  CV: 'La velocidad crítica es una estimación del paso a partir del cual cada minuto se siente más difícil, aunque sigas a la misma velocidad.',
  vLT: 'El cuerpo produce lactato al obtener energía. Cuando sube la intensidad, puede acumularse en la sangre más rápido de lo que el cuerpo lo utiliza. vLT estima el paso asociado a ese cambio.',
  vVO2: 'VO₂ máx. es la mayor cantidad de oxígeno que tu cuerpo puede usar por minuto durante un esfuerzo intenso. La v indica la velocidad asociada. Aquí la ves convertida en minutos por kilómetro o por milla.',
};

// Each entry pairs the term used on screen with an explanation in plain language.
export const guideTopics = {
  start: {
    title: '¿Cuánto tardaría en mi próxima carrera?',
    use: '¿Es tu primera vez? Toca 5K para cargar un ejemplo y escribe 10 en Meta. Si ya corriste 5 km, pon tu propio tiempo para ver cómo cambia la estimación.',
    hint: 'Distancia, meta y promedios de los botones',
    entries: [
      ['1. ¿Cuánto corriste?', 'Tu marca combina dos datos. Por ejemplo, 5 kilómetros en media hora. En Distancia escribe 5. También puedes usar una salida por tu colonia.'],
      ['2. ¿Cuánto tardaste?', 'Escribe 30:00 en Tiempo. Verás 6:00 min/km en Ritmo. Eso significa que, en promedio, cada kilómetro te tomó 6 minutos.'],
      ['3. ¿Cuánto tardaría en correr 10 km?', 'Pon 10 en Meta. En el recuadro de color verás cuánto podrías tardar en total y cuántos minutos te tomaría cada kilómetro.'],
      ['¿Qué significan 5K y 10K?', 'La K indica kilómetros. Un kilómetro son 1,000 metros. El botón 21K usa la distancia del medio maratón (21.0975 km) y 42K la del maratón (42.195 km).'],
      ['¿De quién son los promedios?', 'Runbundle promedia tiempos de carrera de personas de distintos países. El botón 1K usa el ritmo medio de entrenamiento de usuarios de Garmin. Son ejemplos para empezar. Cada botón reemplaza el tiempo que escribiste.'],
      ['¿Cómo conservo mi marca?', 'Este navegador recuerda tu último cálculo válido. Toca Guardar para añadirlo a Favoritos antes de probar otra marca.'],
    ],
  },
  pace: {
    title: '¿Cómo sé si voy al paso que quiero?',
    use: '¿Vas muy rápido? Si querías recorrer cada kilómetro en 6 minutos y el reloj marca 5:40 al terminar el primero, vas 20 segundos más rápido. Si marca 6:20, tardaste 20 segundos más.',
    hint: 'Tiempo total, min/km y segundos',
    entries: [
      ['Tiempo total', '25:30 se lee 25 minutos y 30 segundos. Con tres grupos, 1:05:30 se lee 1 hora, 5 minutos y 30 segundos. En un tramo corto, 1:20.5 incluye medio segundo más.'],
      ['Ritmo o pace', 'Es el tiempo medio que tardas en recorrer un kilómetro. 5:30 min/km significa 5 minutos y 30 segundos por kilómetro. A 5:00 vas más rápido que a 6:00 porque tardas menos.'],
      ['Cómo se calcula', 'Divide el tiempo total entre los kilómetros. Si tardas 27:30 en 5 km, son 1,650 segundos entre 5. Eso da 330 segundos por kilómetro, o 5:30 min/km.'],
      ['Si mantienes el mismo ritmo', 'Multiplica el ritmo por la distancia. A 5:30 min/km, recorrer 10 km toma 55:00. Una predicción de carrera puede dar otro tiempo porque tiene en cuenta la distancia y el esfuerzo.'],
      ['Cómo escribirlo en el celular', 'Escribe 530 para 5:30 o 10530 para 1:05:30 en Tiempo. En el selector puedes usar Manual para escribir o Ruedas para deslizar las columnas. Toca Aceptar para aplicar el valor. La app redondea las cifras que ves y calcula con el valor original.'],
    ],
  },
  table: {
    title: '¿Cómo comparo dos distancias?',
    use: 'Si dudas entre 5 y 10 km, compara la columna Tiempo de esas dos filas. Toca la distancia que quieras explorar. Para volver a encontrar una distancia poco habitual, márcala con la estrella.',
    hint: 'Tiempos equivalentes, meta y estrella',
    entries: [
      ['Una carrera por fila', 'Busca 10 km. Si ves 51:55 y 5:12 min/km, tardarías unos 51 minutos y 55 segundos en esa carrera, a unos 5 minutos y 12 segundos por kilómetro.'],
      ['¿Sumo los tiempos?', 'Cada fila empieza desde cero. La fila de 5 km estima una carrera de 5 km. Para saber qué debe marcar tu reloj a mitad de una carrera de 10 km, consulta los tiempos acumulados en Entrenamiento.'],
      ['Tu marca y Meta', 'Tu marca identifica el dato de partida. Toca otra distancia en la primera columna para usarla como meta. Solo cambia la distancia que quieres estimar.'],
      ['Resumen y estrella', 'Resumen reúne las carreras habituales y las distancias que fijaste con la estrella. Cada 1 km muestra 1, 2, 3… y Cada 5 km muestra 5, 10, 15… hasta 160 km.'],
      ['¿Por qué el botón 10K dice otra cosa?', 'El botón carga el promedio de otros corredores. La fila de 10 km se calcula a partir de la marca que tienes ahora y del método elegido.'],
      ['¿Qué significa el guion?', 'La app muestra — cuando falta un dato o el cálculo queda fuera del rango que puede estimar. Revisa los campos o prueba Equivalencias de 5 km en Opciones de cálculo.'],
    ],
  },
  methods: {
    title: '¿Qué método me conviene?',
    use: 'Para empezar, deja McMillan. Verás cuánto podrías tardar en otra distancia y a qué ritmo correr con calma. Prueba Daniels para comparar dos carreras con una misma puntuación, o Riegel para consultar solo tiempos de llegada.',
    hint: 'McMillan, Daniels y Riegel',
    entries: [
      ['¿Por qué hay tres resultados?', 'Cada método supone algo distinto sobre cuánto cambia tu paso al correr más lejos. Para comparar, usa la misma marca y la misma meta. Aquí usamos 5 km en 25:00 para estimar 10 km.'],
      ['McMillan · 51:55', 'Es la opción inicial. La app convierte tu marca a un tiempo equivalente de 5 km. Luego aplica un factor según la meta. Para 10 km multiplica esos 25 minutos por 2.07667 aproximadamente. También estima ritmos de entrenamiento.'],
      ['¿Cuándo cambio el modelo de McMillan?', 'Puedes dejar Equivalencias de 5 km. Para comparar otra estimación, elige Modelo por distancia. La app usa la fórmula de la carrera más cercana a la que corriste y ajusta las distancias intermedias con Riegel.'],
      ['Daniels · 51:53', 'Usa cuánto corriste y cuánto tardaste para estimar tu nivel, llamado VDOT. En este ejemplo da 38.3. Luego busca qué tiempo en 10 km corresponde a ese mismo nivel.'],
      ['Riegel · 52:07', 'En este ejemplo, correr el doble de distancia toma algo más del doble de tiempo. La app divide 10 entre 5, eleva el resultado a 1.06 y lo multiplica por los 25 minutos iniciales.'],
      ['¿Qué tan precisa es la estimación?', 'El cálculo usa tu marca. No conoce las subidas, el clima ni cuánto has entrenado para esa distancia. Pasar de una carrera corta a un maratón deja mucha incertidumbre.'],
    ],
  },
  training: {
    title: '¿A qué ritmo salgo a correr?',
    use: '¿Quieres correr y poder seguir platicando? Mira Rodaje suave. ¿Hoy vas a recorrer más distancia de la que acostumbras? Busca Fondo. Elige la fila que describe lo que quieres hacer.',
    hint: 'Rodaje, fondo, tempo, umbral y recuperación',
    entries: [
      ['¿Cuál de los dos números uso?', 'Los dos son los extremos de un mismo rango. Entre 6:00 y 6:30 min/km caben muchos ritmos. Si recorres un kilómetro en 6 minutos y 15 segundos, estás dentro de ese rango.'],
      ['¿De dónde salen los ritmos?', 'McMillan calcula un ritmo rápido y otro lento para cada tipo de esfuerzo a partir de tu marca. Daniels usa una puntuación llamada VDOT. Si tocaste un promedio, los ritmos son ejemplos.'],
      ['Recuperación y rodaje suave', 'Recuperación es un trote muy ligero después de un esfuerzo. Un rodaje suave es una carrera cómoda en la que puedes conversar.'],
      ['¿Qué tan largo es un fondo?', 'Depende de cuánto sueles correr. Si normalmente haces 3 km, una salida de 5 km ya puede ser larga para ti. La tabla te muestra el paso, tú eliges la distancia.'],
      ['Ritmo sostenido y tempo', 'Sostenido significa mantener un paso uniforme algo más vivo que el suave. Tempo es un tramo exigente pero controlado. Si lo divides en tramos con pausas, son intervalos de tempo.'],
      ['Umbral y doble umbral', 'El umbral es una referencia de esfuerzo fuerte que aún puedes sostener. Doble umbral describe dos sesiones de ese tipo el mismo día. Es una práctica avanzada.'],
      ['Maratón, intervalos y repeticiones', 'Maratón indica el paso estimado para 42.195 km. En Daniels, los intervalos alternan esfuerzos intensos y recuperación. Las repeticiones son tramos cortos y rápidos con descansos más largos.'],
    ],
    source: ['Guía de entrenamiento de McMillan', 'https://www.mcmillanrunning.com/training-plan-guide/'],
  },
  markers: {
    title: '¿Cuándo necesito CV, vLT o VO₂ máx.?',
    use: 'Para estimar cuánto tardarías o cómo correr con calma, puedes saltarte estas tres cifras. Sirven para entender por qué un ritmo se siente exigente y otro solo se aguanta un rato.',
    hint: 'Velocidad crítica, lactato y consumo de oxígeno',
    entries: [
      ['¿Qué me dice el número?', 'Si junto a CV ves 5:20 min/km, estás leyendo un ritmo de carrera. Significa 5 minutos y 20 segundos por kilómetro. La app lo estima con tu marca. Para medir el lactato o el consumo de oxígeno hacen falta otras pruebas.'],
      ['CV · Velocidad crítica', markerTerms.CV],
      ['vLT · Ritmo de umbral de lactato', markerTerms.vLT],
      ['vVO₂ · Ritmo al VO₂ máximo', markerTerms.vVO2],
    ],
    source: ['Estudio sobre velocidad crítica en corredores', 'https://pubmed.ncbi.nlm.nih.gov/39048094/'],
  },
  daniels: {
    title: '¿Para qué me sirve el VDOT?',
    use: '¿Te fue mejor en los 5 km de mayo o en los 10 km de junio? Ingresa cada resultado en Daniels y anota su VDOT. Si corriste en condiciones parecidas, el número más alto indica el mejor rendimiento según este método.',
    hint: 'Nivel de carrera y ritmos de Daniels',
    entries: [
      ['Un índice de rendimiento', 'VDOT es un número que resume un resultado de carrera. En una misma distancia, un tiempo menor da un VDOT mayor. Por ejemplo, 5 km en 25:00 dan 38.3. Para ver cómo cambia tu rendimiento, compara dos carreras en condiciones parecidas.'],
      ['Cómo se calcula', 'Daniels estima cuánto oxígeno requiere tu velocidad y qué fracción del máximo podrías sostener durante ese tiempo. Divide el primer valor entre esa fracción. El resultado depende de tu carrera y puede diferir de una prueba de laboratorio.'],
      ['¿Tengo que llenar la casilla?', 'Puedes dejarla vacía. La app calcula el número por ti. Si escribes otro, verás qué ritmos de entrenamiento corresponderían a ese nivel. Borra el número para volver a tu marca.'],
      ['¿Qué significa 100 % del VDOT?', 'En Opciones de cálculo se muestra cuánto tardarías si mantuvieras la velocidad asociada a ese nivel de esfuerzo durante toda la carrera. La estimación principal ajusta el esfuerzo según la duración.'],
    ],
    source: ['Tipos de entrenamiento de Daniels en V.O2', 'https://vdoto2.com/learn-more/training-definitions'],
  },
  intervals: {
    title: '¿Qué tiempo debería marcar el cronómetro?',
    use: 'Imagina que corres 400 metros, descansas y vuelves a correr otros 400. Para saber si mantuviste el paso, compara lo que tardaste en cada tramo. Deja fuera el descanso.',
    hint: 'Tramos, pausas, crucero, velocidad y sprint',
    entries: [
      ['¿Qué significa 4 × 400 m?', 'Son cuatro tramos de 400 metros. Busca 0.4 km en la tabla. Tiempo indica cuánto tardarías en uno solo. Los cuatro juntos suman 1.6 km.'],
      ['¿Por qué veo 2:00 y 5:00?', 'A un ritmo de 5:00 min/km recorres un kilómetro en 300 segundos. Para 400 metros multiplica 300 por 0.4. Son 120 segundos, es decir, 2:00 por tramo. Si ves un rango, la app hace esa cuenta para ambos extremos.'],
      ['Crucero, velocidad y sprint', 'Crucero son tramos a un esfuerzo fuerte pero controlado separados por pausas breves. Velocidad son tramos rápidos. Sprint son esfuerzos muy cortos y veloces.'],
      ['¿Soy fondista o velocista?', 'Piensa en qué se te facilita más. ¿Seguir corriendo durante mucho tiempo? Prueba Fondista. ¿Correr muy rápido una distancia corta? Prueba Velocista. Puedes cambiar y comparar los tiempos sin perder tu marca.'],
    ],
  },
  heart: {
    title: '¿Cómo comparo mi pulso con el reloj?',
    use: '¿Qué significa ver 120 en el reloj? Si estás mirando el pulso, son 120 latidos en un minuto. Busca la fila que describe cómo corriste y compara esa cifra con los dos extremos de la columna que usa tu reloj.',
    hint: 'Frecuencia cardiaca, lpm, máxima y reserva',
    entries: [
      ['¿Cómo leo 108–126 lpm?', 'Las letras lpm significan latidos por minuto. Si el reloj registró 120, ese valor cae entre 108 y 126. Estos números son un ejemplo.'],
      ['Reposo y máxima', 'Reposo es tu pulso cuando estás en calma. Máxima es el valor más alto que puedes alcanzar con un esfuerzo intenso. Si la dejas vacía, la app promedia ocho estimaciones basadas en la edad. Los nombres como Tanaka identifican las fórmulas.'],
      ['Columna Máxima', 'Se aplica un porcentaje al pulso máximo. En Recuperación, la app usa del 60 al 70 %. Con una máxima de 180, se multiplica 180 por 0.60 y por 0.70. El rango es 108–126 lpm.'],
      ['Columna Reserva', 'Resta el reposo de la máxima. Con 180 y 60, quedan 120. Para Recuperación se toma del 55 al 65 % de esos 120 y se vuelven a sumar los 60 de reposo. El resultado es 126–138 lpm.'],
      ['¿Cuál de las dos leo?', 'Son dos formas de calcular zonas. Si comparas con un reloj, revisa cuál usa. Los porcentajes cambian según la sesión. La máxima estimada puede diferir de la tuya. Estas cifras orientativas no establecen límites médicos personales.'],
    ],
    source: ['Intensidad del ejercicio y pulso en Mayo Clinic', 'https://www.mayoclinic.org/es/healthy-lifestyle/fitness/in-depth/exercise-intensity/art-20046887'],
  },
  units: {
    title: '¿Qué velocidad pongo en la caminadora?',
    use: '¿Quieres repetir en la caminadora el paso que llevabas en la calle? Si tardabas 6 minutos por kilómetro, elige min/km y escribe 6:00. En la fila km/h verás 10. Si la máquina usa millas, busca mph.',
    hint: 'Minutos por kilómetro, km/h y millas',
    entries: [
      ['Ritmo y velocidad', 'El ritmo dice cuánto tardas en recorrer una distancia. La velocidad dice qué distancia avanzas en una hora. Al correr más rápido, bajan los minutos por kilómetro y suben los kilómetros por hora.'],
      ['De min/km a km/h', 'Una hora tiene 60 minutos. Si tardas 5 minutos por kilómetro, divide 60 entre 5. Eso da 12 km/h. Si ves 5:30, usa 5.5 minutos porque 30 segundos son medio minuto.'],
      ['De km/h a min/km', 'Si la caminadora marca 10 km/h, divide 60 entre 10. El resultado es 6:00 min/km.'],
      ['Millas, min/mi y mph', 'Una milla equivale a 1.609344 km. Min/mi indica minutos por milla y mph indica millas por hora. A 5:00 min/km tardas unos 8:03 por milla.'],
      ['Volver a tu carrera', 'Borra el dato de Valor para recuperar las conversiones de tu marca.'],
    ],
  },
};

// Read the same rounded value the runner sees on screen.
const timeParts = new Intl.ListFormat('es-MX');
export function clockInWords(clock) {
  if (clock === '—') return clock;
  const [seconds, minutes, hours] = clock.split(':').reverse().map(Number);
  const part = (n, unit) => n && n + ' ' + unit + (n === 1 ? '' : 's');
  return timeParts.format([
    part(hours, 'hora'), part(minutes, 'minuto'), part(Math.floor(seconds), 'segundo'),
    part(Math.round((seconds % 1) * 10), 'décima'),
  ].filter(Boolean)) || '0 segundos';
}

function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replaceAll('×', 'x').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function searchGuide(query) {
  const words = normalize(query).split(' ');
  return Object.entries(guideTopics).filter(([, topic]) => {
    const text = normalize([topic.title, topic.hint, topic.use, ...topic.entries.flat()].join(' '));
    return words.every(word => text.includes(word));
  });
}

// These labels describe the formulas applied by the local running library.
export const pulseFormulas = {
  Londeree: '206.3 − 0.711 × edad', Miller: '217 − 0.85 × edad',
  Jackson: '206.9 − 0.67 × edad', Whyte: '202 − 0.55 × edad',
  Oakland: '191.5 − 0.007 × edad × edad', Tanaka: '208 − 0.7 × edad',
  Wisloff: '211 − 0.64 × edad', Robergs: '205.8 − 0.685 × edad',
};

export const pulsePercentages = {
  recovery_jogs: ['60–70', '55–65'], long_runs: ['60–85', '55–78'], easy_runs: ['60–85', '55–78'],
  'steady-state_runs': ['83–87', '75–80'], tempo_runs: ['85–90', '80–85'],
  tempo_intervals: ['87–92', '82–87'], cruise: ['87–92', '85–90'],
  speed: ['90–100', '90–100'], sprint: ['90–100', '90–100'],
};

export const trainingTerms = {
  recovery_jogs: 'Después de un esfuerzo, se trata de moverte con mucha calma. Es el trote más suave de la tabla.',
  easy_runs: 'Un rodaje suave es una salida a baja intensidad. Sirve para pasar más tiempo corriendo sin convertir cada salida en una carrera contra el reloj.',
  long_runs: 'Es una de las salidas más largas de tu semana. Sirve para practicar cómo mantener el esfuerzo durante más tiempo.',
  'steady-state_runs': 'Mantienes un paso uniforme, algo más vivo que el rodaje suave. La idea es evitar cambios bruscos de velocidad.',
  double: 'El umbral es un esfuerzo fuerte que aún puedes sostener. Doble umbral significa entrenar cerca de ese esfuerzo dos veces el mismo día. Es una práctica avanzada.',
  tempo_runs: 'Es un tramo continuo a un paso exigente pero controlado. Hablar se vuelve más difícil que en un rodaje suave.',
  tempo_intervals: 'Alternas tramos exigentes que todavía puedes controlar con pausas cortas. Tempo es el nombre que recibe ese esfuerzo sostenido.',
  cruise: 'Corres varios tramos a un paso exigente que puedes repetir, con pausas breves entre ellos. Ese paso se acerca a lo que se llama umbral.',
  marathon: 'Un maratón mide 42.195 km. Esta cifra estima el tiempo medio por kilómetro para completar esa distancia.',
  threshold: 'Es un esfuerzo fuerte que todavía puedes mantener durante un tramo prolongado. A un paso mayor te fatigarías antes.',
  interval: 'Alternas tramos intensos con pausas para recuperar el aliento. La cifra corresponde al ritmo de los tramos intensos.',
  repetition: 'Son tramos cortos y rápidos, separados por descansos amplios para volver a correr con soltura.',
  speed: 'Son tramos rápidos con una pausa entre cada uno. El tiempo de la fila es para una sola repetición.',
  sprint: 'Es un esfuerzo muy corto y veloz. Cada fila muestra cuánto duraría un tramo de la distancia indicada.',
};

export const fieldUses = {
  distance: 'Escribe cuántos kilómetros recorriste. Por ejemplo, si diste dos vueltas a un parque de 1 km, escribe 2. En Meta puedes probar otra distancia.',
  target: '¿Te da tiempo de correr 5 km antes de ir al trabajo? Pon 5 aquí y mira el tiempo estimado. Puedes cambiarlo a 3 para comparar.',
  time: 'Si tu reloj dice que terminaste en 32:15, escribe ese tiempo aquí. La app te dirá cuánto tardaste en promedio por kilómetro.',
  pace: 'Si tu reloj muestra el ritmo medio de la carrera, escríbelo aquí para reconstruir el tiempo total. Usa el promedio de toda la salida.',
};

export const unitUses = {
  pace: 'Si el reloj muestra minutos por kilómetro, compara esta cifra con el tiempo de tu último kilómetro para saber si fuiste más rápido o más lento.',
  kmh: 'Busca las letras km/h en la caminadora. Esta cifra te permite repetir en ella el mismo paso que llevabas en la calle.',
  mile: 'Si tu reloj marca una vuelta cada milla, compara el tiempo de esa vuelta con esta cifra. Una milla es más larga que un kilómetro.',
  mph: 'Busca esta cifra si la pantalla de la caminadora dice mph. Para esa máquina necesitas la velocidad en millas por hora.',
};

export const trainingUses = {
  easy_runs: 'Úsalo para correr a gusto. Prueba decir una frase completa. Si te falta aire para terminarla, baja el paso aunque ya estés dentro del rango.',
  recovery_jogs: 'Después de correr rápido, quizá sigas trotando mientras recuperas el aliento. Esta fila te ayuda a reconocer qué tan despacio sería ese trote.',
  long_runs: '¿Sueles empezar rápido y terminar caminando? Compara el tiempo de tu primer kilómetro con esta fila. Te ayudará a ver si saliste más rápido de lo que pensabas.',
  'steady-state_runs': 'Para practicar un paso uniforme, compara en el reloj dos kilómetros seguidos en terreno similar. Observa si aceleraste o frenaste sin darte cuenta.',
  tempo_runs: 'Piensa en una salida en la que empezaste despacio, aceleraste durante varios minutos y luego aflojaste. Compara solo la parte exigente con esta fila.',
  tempo_intervals: '¿Pudiste mantener el mismo esfuerzo después de una pausa? Compara el tiempo de dos tramos de igual distancia. Cuenta solo los minutos que pasaste corriendo en cada uno.',
  cruise: 'Para ver cuánto tardarías en sostener este paso durante 800 metros, abre Intervalos, luego Crucero y busca 0.8 km. La columna Tiempo te da la respuesta.',
  double: 'Puedes saltarte esta fila si estás empezando. El nombre describe dos entrenamientos en un día. No tienes que duplicar la velocidad ni la distancia.',
  marathon: '¿Qué paso llevarías durante un maratón? Aquí ves cuánto tardarías en cada kilómetro. Para ver el tiempo completo, busca 42.195 km en Resumen.',
  threshold: '¿Por qué un pequeño aumento de velocidad puede sentirse tan pesado? Cerca de este ritmo, acelerar un poco puede acortar mucho el tiempo que aguantas corriendo.',
  interval: 'Cuando alternas carrera rápida y caminata, el promedio de toda la salida incluye ambas. Para comparar con esta fila, mira solo el ritmo del tramo rápido.',
  repetition: 'Imagina que corres dos veces entre los mismos dos puntos. Si tardaste 50 segundos la primera vez y 54 la segunda, la segunda te tomó 4 segundos más.',
  speed: 'Para comparar varias repeticiones, revisa el cronómetro al terminar cada tramo. Si tardas más en el último que en el primero, tu paso bajó.',
  sprint: 'En un tramo muy corto, consulta los segundos al terminar. El ritmo instantáneo del reloj puede cambiar mucho antes de llegar al final.',
  CV: 'Te ayuda a entender por qué puedes mantener un paso durante varios minutos y agotarte pronto al acelerar un poco. Compara esta cifra con el ritmo de un tramo que te costó terminar.',
  vLT: '¿Recuerdas un tramo en el que cada vez te costaba más seguir al mismo paso? Puedes comparar su ritmo con esta estimación. La app no mide cuánto lactato hay en tu sangre.',
  vVO2: 'Esta cifra te da una idea de lo rápido que irías en un esfuerzo muy intenso. Para saber a qué paso podrías salir a correr con calma, consulta Rodaje suave.',
};
