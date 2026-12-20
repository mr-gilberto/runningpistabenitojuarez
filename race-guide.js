export const markerTerms = {
  CV: 'Es un paso cercano al límite entre un esfuerzo fuerte que se estabiliza y uno que sigue aumentando aunque mantengas la misma velocidad.',
  vLT: 'El cuerpo produce lactato al obtener energía. Cuando sube la intensidad, puede acumularse en la sangre más rápido de lo que el cuerpo lo utiliza. vLT estima el paso asociado a ese cambio.',
  vVO2: 'VO₂ máx. es la mayor cantidad de oxígeno que tu cuerpo puede usar por minuto durante un esfuerzo intenso. La v indica la velocidad asociada. Aquí la ves convertida en minutos por kilómetro o por milla.',
};

// Each entry pairs the term used on screen with an explanation in plain language.
export const guideTopics = {
  start: {
    title: '¿Cuánto tardaría en mi próxima carrera?',
    use: 'Si corriste 5 km y quieres probar 10, usa los 5 km como punto de partida. Escribe 10 en Meta y mira el recuadro de color para hacerte una idea de cuánto tiempo reservar.',
    hint: 'Distancia, meta y promedios de los botones',
    entries: [
      ['1. Elige una carrera', 'Tu marca es el tiempo que hiciste en una distancia. Si corriste 5 kilómetros, escribe 5 en Distancia. Si aún no tienes un tiempo, toca 5K para probar con un promedio.'],
      ['2. Escribe un solo dato', 'Si tardaste media hora, pon 30:00 en Tiempo. La app calcula 6:00 min/km en Ritmo. Si solo conoces el ritmo, escríbelo y verás el tiempo total.'],
      ['3. Elige tu meta', 'Para saber cuánto podrías tardar en 10 kilómetros, escribe 10 en Meta. Lee el recuadro de color. El primer número es el tiempo de llegada y el segundo es el ritmo medio para esa distancia.'],
      ['¿Qué significan 5K y 10K?', 'La K indica kilómetros. Un kilómetro son 1,000 metros. El botón 21K usa la distancia del medio maratón (21.0975 km) y 42K la del maratón (42.195 km).'],
      ['¿De quién son los promedios?', 'Runbundle promedia tiempos de carrera de personas de distintos países. El botón 1K usa el ritmo medio de entrenamiento de usuarios de Garmin. Son ejemplos para empezar. Cada botón reemplaza el tiempo que escribiste.'],
      ['¿Cómo conservo mi marca?', 'Este navegador recuerda tu último cálculo válido. Toca Guardar para añadirlo a Favoritos antes de probar otra marca.'],
    ],
  },
  pace: {
    title: '¿Cómo sé si voy al paso que quiero?',
    use: 'Compara el último kilómetro de tu reloj con el ritmo que buscas. Si querías 6:00 y ves 5:40, lo hiciste 20 segundos más rápido. Si ves 6:20, tardaste 20 segundos más.',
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
    use: 'Empieza con McMillan para ver carreras y entrenamientos. Elige Daniels si tu plan menciona VDOT. Usa Riegel si solo buscas tiempos de llegada. Cambiar de método conserva tus datos.',
    hint: 'McMillan, Daniels y Riegel',
    entries: [
      ['¿Por qué hay tres resultados?', 'Cada método supone algo distinto sobre cuánto cambia tu paso al correr más lejos. Para comparar, usa la misma marca y la misma meta. Aquí usamos 5 km en 25:00 para estimar 10 km.'],
      ['McMillan · 51:55', 'Es la opción inicial. La app convierte tu marca a un tiempo equivalente de 5 km. Luego aplica un factor según la meta. Para 10 km multiplica esos 25 minutos por 2.07667 aproximadamente. También estima ritmos de entrenamiento.'],
      ['Modelo por distancia', 'Esta opción de McMillan usa una fórmula específica de la carrera de referencia más cercana a tu marca. Para metas sin fórmula propia, la app ajusta la equivalencia más cercana con Riegel.'],
      ['Daniels · 51:53', 'Usa cuánto corriste y cuánto tardaste para estimar tu nivel, llamado VDOT. En este ejemplo da 38.3. Luego busca qué tiempo en 10 km corresponde a ese mismo nivel.'],
      ['Riegel · 52:07', 'Al duplicar la distancia, supone que tardarás algo más del doble. Divide la meta entre la distancia inicial, eleva el resultado a 1.06 y multiplica por el tiempo inicial. Aquí se multiplican 25 minutos por 2.085 aproximadamente. Solo calcula carreras.'],
      ['¿Qué tan precisa es la estimación?', 'El cálculo usa tu marca. No conoce las subidas, el clima ni cuánto has entrenado para esa distancia. Pasar de una carrera corta a un maratón deja mucha incertidumbre.'],
    ],
  },
  training: {
    title: '¿A qué ritmo salgo a correr?',
    use: 'Para una salida tranquila, busca Rodaje suave. Si tu plan dice “fondo”, consulta esa fila. Lee solo la sesión que vas a hacer hoy. Las filas son opciones para días distintos.',
    hint: 'Rodaje, fondo, tempo, umbral y recuperación',
    entries: [
      ['Cómo leer un rango', '6:00 – 6:30 min/km significa entre 6 minutos y 6 minutos y medio por kilómetro. El primer extremo es el más rápido. 6:15 está dentro de ese rango.'],
      ['¿De dónde salen los rangos?', 'McMillan usa tu marca en una fórmula distinta para cada tipo de sesión. Calcula un límite rápido y otro lento. Daniels usa tu VDOT para estimar el paso de cada esfuerzo. Un solo valor indica un ritmo de referencia.'],
      ['Recuperación y rodaje suave', 'Recuperación es un trote muy ligero después de un esfuerzo. Un rodaje suave es una carrera cómoda en la que puedes conversar.'],
      ['Resistencia y fondo', 'Resistencia es la capacidad de seguir corriendo durante más tiempo. El fondo es una salida larga para practicarlo. La tabla muestra el ritmo y tú eliges la duración.'],
      ['Ritmo sostenido y tempo', 'Sostenido significa mantener un paso uniforme algo más vivo que el suave. Tempo es un tramo exigente pero controlado. Si lo divides en tramos con pausas, son intervalos de tempo.'],
      ['Umbral y doble umbral', 'El umbral es una referencia de esfuerzo fuerte que aún puedes sostener. Doble umbral describe dos sesiones de ese tipo el mismo día. Es una práctica avanzada.'],
      ['Maratón, intervalos y repeticiones', 'Maratón indica el paso estimado para 42.195 km. En Daniels, los intervalos alternan esfuerzos intensos y recuperación. Las repeticiones son tramos cortos y rápidos con descansos más largos.'],
    ],
    source: ['Guía de entrenamiento de McMillan', 'https://www.mcmillanrunning.com/training-plan-guide/'],
  },
  markers: {
    title: '¿Cuándo necesito CV, vLT o VO₂ máx.?',
    use: 'Consulta estas referencias si tu plan menciona alguna de ellas. Si solo quieres saber cuánto tardarías en una carrera, puedes saltarte las tres y mirar la estimación de tu meta.',
    hint: 'Velocidad crítica, lactato y consumo de oxígeno',
    entries: [
      ['Cómo leer estos valores', 'La app usa tu distancia y tu tiempo para estimar tres ritmos. Si ves 5:20 min/km junto a CV, ese es el paso estimado para ese esfuerzo. Son aproximaciones basadas en carreras, sin mediciones de laboratorio.'],
      ['CV · Velocidad crítica', markerTerms.CV],
      ['vLT · Ritmo de umbral de lactato', markerTerms.vLT],
      ['vVO₂ · Ritmo al VO₂ máximo', markerTerms.vVO2],
    ],
    source: ['Estudio sobre velocidad crítica en corredores', 'https://pubmed.ncbi.nlm.nih.gov/39048094/'],
  },
  daniels: {
    title: '¿Para qué me sirve el VDOT?',
    use: 'Si tu plan usa Daniels, deja la casilla vacía para ver los ritmos que corresponden a tu marca actual. Si tu entrenador te dio un VDOT, escríbelo para consultar sus ritmos.',
    hint: 'Nivel de carrera y ritmos de Daniels',
    entries: [
      ['Un índice de rendimiento', 'VDOT es un número que resume un resultado de carrera. En una misma distancia, un tiempo menor da un VDOT mayor. Por ejemplo, 5 km en 25:00 dan 38.3. Para ver cómo cambia tu rendimiento, compara dos carreras en condiciones parecidas.'],
      ['Cómo se calcula', 'Daniels estima cuánto oxígeno requiere tu velocidad y qué fracción del máximo podrías sostener durante ese tiempo. Divide el primer valor entre esa fracción. El resultado depende de tu carrera y puede diferir de una prueba de laboratorio.'],
      ['¿Qué cambia al editarlo?', 'Puedes probar otro nivel para ver cómo cambiarían tus ritmos de entrenamiento. Las predicciones de carrera siguen usando tu marca. Borra el número para volver al cálculo automático.'],
      ['¿Qué significa 100 % del VDOT?', 'En Opciones de cálculo se muestra cuánto tardarías si mantuvieras la velocidad asociada a ese nivel de esfuerzo durante toda la carrera. La estimación principal ajusta el esfuerzo según la duración.'],
    ],
    source: ['Tipos de entrenamiento de Daniels en V.O2', 'https://vdoto2.com/learn-more/training-definitions'],
  },
  intervals: {
    title: '¿Qué tiempo debería marcar el cronómetro?',
    use: 'Si tu plan dice “4 × 400 m”, busca 0.4 km en el tipo de sesión indicado. Consulta Tiempo al terminar cada uno de los cuatro tramos. Cuenta las pausas por separado.',
    hint: 'Tramos, pausas, crucero, velocidad y sprint',
    entries: [
      ['Un tramo a la vez', 'Imagina que corres 400 metros, descansas y vuelves a correr otros 400. Cada tramo mide 0.4 km. La columna Tiempo corresponde a un tramo y excluye el descanso.'],
      ['¿Por qué veo 2:00 y 5:00?', 'A un ritmo de 5:00 min/km recorres un kilómetro en 300 segundos. Para 400 metros multiplica 300 por 0.4. Son 120 segundos, es decir, 2:00 por tramo. Si ves un rango, la app hace esa cuenta para ambos extremos.'],
      ['Crucero, velocidad y sprint', 'Crucero son tramos a un esfuerzo fuerte pero controlado separados por pausas breves. Velocidad son tramos rápidos. Sprint son esfuerzos muy cortos y veloces.'],
      ['Fondista o velocista', 'Elige Fondista si se te da mejor mantener el paso en carreras largas. Elige Velocista si destacas en tramos cortos. El perfil cambia las fórmulas de velocidad y sprint. Los ritmos de crucero se mantienen.'],
    ],
  },
  heart: {
    title: '¿Cómo comparo mi pulso con el reloj?',
    use: 'Busca la sesión que hiciste y revisa si tu reloj calcula zonas con la máxima o con la reserva. Compara el registro con esa columna. Si no usas pulsómetro, puedes omitir esta sección.',
    hint: 'Frecuencia cardiaca, lpm, máxima y reserva',
    entries: [
      ['Latidos por minuto (lpm)', 'La frecuencia cardiaca es el número de veces que late tu corazón en un minuto. Una fila con 108–126 lpm representa un intervalo de pulsaciones para ese tipo de sesión.'],
      ['Reposo y máxima', 'Reposo es tu pulso cuando estás en calma. Máxima es el valor más alto que puedes alcanzar con un esfuerzo intenso. Si la dejas vacía, la app promedia ocho estimaciones basadas en la edad. Los nombres como Tanaka identifican las fórmulas.'],
      ['Columna Máxima', 'Se aplica un porcentaje al pulso máximo. En Recuperación, la app usa del 60 al 70 %. Con una máxima de 180, se multiplica 180 por 0.60 y por 0.70. El rango es 108–126 lpm.'],
      ['Columna Reserva', 'Resta el reposo de la máxima. Con 180 y 60, quedan 120. Para Recuperación se toma del 55 al 65 % de esos 120 y se vuelven a sumar los 60 de reposo. El resultado es 126–138 lpm.'],
      ['¿Cuál de las dos leo?', 'Son dos formas de calcular zonas. Si comparas con un reloj, revisa cuál usa. Los porcentajes cambian según la sesión. La máxima estimada puede diferir de la tuya. Estas cifras orientativas no establecen límites médicos personales.'],
    ],
    source: ['Intensidad del ejercicio y pulso en Mayo Clinic', 'https://www.mayoclinic.org/es/healthy-lifestyle/fitness/in-depth/exercise-intensity/art-20046887'],
  },
  units: {
    title: '¿Qué velocidad pongo en la caminadora?',
    use: 'Si tu plan dice 6:00 min/km y la caminadora usa km/h, elige min/km, escribe 6:00 y busca la fila km/h. Verás 10. Si la máquina usa millas por hora, lee mph.',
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
  double: 'Son dos sesiones a un esfuerzo fuerte pero controlado el mismo día. Es una práctica avanzada. La cifra describe el ritmo de los tramos de trabajo.',
  tempo_runs: 'Es un tramo continuo a un paso exigente pero controlado. Hablar se vuelve más difícil que en un rodaje suave.',
  tempo_intervals: 'Divides un esfuerzo de tempo en varios tramos con pausas cortas. El ritmo se refiere a los tramos de esfuerzo.',
  cruise: 'Son tramos a un esfuerzo cercano al umbral, el paso fuerte que aún puedes sostener. Entre los tramos haces pausas breves.',
  marathon: 'Es el ritmo estimado para una carrera de 42.195 km. En esta tabla se usa como referencia de entrenamiento.',
  threshold: 'Es un esfuerzo fuerte que todavía puedes mantener durante un tramo prolongado. A un paso mayor te fatigarías antes.',
  interval: 'Alternas tramos intensos con pausas para recuperar el aliento. La cifra corresponde al ritmo de los tramos intensos.',
  repetition: 'Son tramos cortos y rápidos, separados por descansos amplios para volver a correr con soltura.',
  speed: 'Son tramos rápidos con una pausa entre cada uno. El tiempo de la fila es para una sola repetición.',
  sprint: 'Es un esfuerzo muy corto y veloz. Cada fila muestra cuánto duraría un tramo de la distancia indicada.',
};

export const fieldUses = {
  distance: 'Busca en tu reloj o celular la distancia de una carrera reciente. Escríbela aquí y pon la que quieres probar en Meta.',
  target: 'Úsala para comparar opciones. Prueba 5 y luego 10 para ver cuánto tiempo extra te llevaría correr el doble.',
  time: 'Si tu reloj dice que terminaste en 32:15, escribe ese tiempo aquí. La app te dirá cuánto tardaste en promedio por kilómetro.',
  pace: 'Si tu reloj muestra el ritmo medio de la carrera, escríbelo aquí para reconstruir el tiempo total. Usa el promedio de toda la salida.',
};

export const unitUses = {
  pace: 'Si el reloj muestra minutos por kilómetro, compara esta cifra con el tiempo de tu último kilómetro para saber si fuiste más rápido o más lento.',
  kmh: 'Usa esta cifra si la caminadora te pide la velocidad en kilómetros por hora y tu plan te da minutos por kilómetro.',
  mile: 'Si tu reloj marca una vuelta cada milla, compara el tiempo de esa vuelta con esta cifra. Una milla es más larga que un kilómetro.',
  mph: 'Busca esta cifra si la pantalla de la caminadora dice mph. Para esa máquina necesitas la velocidad en millas por hora.',
};

export const trainingUses = {
  easy_runs: 'Úsalo para correr a gusto. Prueba decir una frase completa. Si te falta aire para terminarla, baja el paso aunque ya estés dentro del rango.',
  recovery_jogs: 'Si tu plan indica trotar entre dos esfuerzos, usa esta fila para distinguir ese trote de los tramos rápidos. El objetivo es recuperar el aliento.',
  long_runs: 'En una salida larga, revisa el tiempo de tus primeros kilómetros. Si vas más rápido que el rango, quizá estés empezando demasiado deprisa para sostener el paso.',
  'steady-state_runs': 'Para practicar un paso uniforme, compara en el reloj dos kilómetros seguidos en terreno similar. Observa si aceleraste o frenaste sin darte cuenta.',
  tempo_runs: 'Si tu plan incluye un tramo de tempo, compara con esta fila solo la parte exigente. El calentamiento y el regreso suave cambian el promedio de la salida.',
  tempo_intervals: 'Si el plan divide el tempo en bloques, marca cada bloque por separado en tu reloj. Así puedes comparar el primero y el último sin contar las pausas.',
  cruise: 'Si el plan dice “crucero”, busca la distancia de cada tramo en Intervalos. Usa el cronómetro para comprobar si mantuviste un paso parecido en cada repetición.',
  double: 'Consulta esta fila solo si tu plan ya incluye doble umbral. Si estás empezando, puedes omitirla. Para una salida cómoda, busca Rodaje suave.',
  marathon: 'Si tu plan pide unos kilómetros a ritmo de maratón, compara ese tramo con esta cifra. Para conocer el tiempo de llegada, busca 42.195 km en Resumen.',
  threshold: 'Cuando tu plan pida un tramo al umbral, usa este paso como referencia para ese tramo. Compara el ritmo medio del bloque después de terminarlo.',
  interval: 'Si tu plan alterna minutos rápidos y pausas, marca el inicio y el final de cada tramo rápido en el reloj. Compara su ritmo con esta fila.',
  repetition: 'Si tu plan pide repeticiones cortas, compara los tiempos de tramos de la misma distancia para ver si mantuviste la velocidad.',
  speed: 'Para comparar varias repeticiones, revisa el cronómetro al terminar cada tramo. Si tardas más en el último que en el primero, tu paso bajó.',
  sprint: 'En un tramo muy corto, consulta los segundos al terminar. El ritmo instantáneo del reloj puede cambiar mucho antes de llegar al final.',
  CV: 'Si un plan pide correr a velocidad crítica, compara el ritmo medio del tramo con este valor. Para un día tranquilo consulta Rodaje suave.',
  vLT: 'Si tu plan dice “al umbral”, usa esta cifra para interpretar el paso que pide. Compara el tramo de esfuerzo por separado del calentamiento.',
  vVO2: 'Si un plan menciona intervalos a vVO₂ máx., esta fila traduce esa indicación a un ritmo de reloj para los tramos intensos. Puedes omitirla en una carrera suave.',
};
