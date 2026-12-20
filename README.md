# Pista BJ

[Calculadora de ritmo y parciales para la pista Benito Juárez, CDMX](https://mr-gilberto.github.io/runningpistabenitojuarez/). Es una aplicación estática con Vue 3. Funciona sin compilación, cuentas ni backend.

## Para qué sirve la pista

El objetivo es repetir la misma distancia en cada entrenamiento, aunque el GPS del reloj registre diferencias entre sesiones. Usa la longitud del carril y una salida fija para contar las vueltas completas y ubicar la meta del último tramo. Usa el cronómetro para comparar cuánto tardaste. Si cambias de carril, vuelve a calcular las vueltas y los metros adicionales.

Por ejemplo, para repetir 1 km en el carril medio, da dos vueltas de 357 m y corre 286 m más desde la misma salida. El entrenador puede señalar la meta antes de comenzar. El corredor puede usar esa marca para terminar cada repetición sin esperar el aviso de kilómetro del reloj.

## Planear vueltas en el celular

En **Entrenamiento**, elige **Series en metros** para repetir una distancia, **Por km** para indicar una distancia total o **Vueltas seguidas** para correr vueltas completas sin pausas.

En **Vueltas seguidas**, elige el carril y ajusta la cantidad con **−** y **+** o toca el número para elegir de 1 a 27 vueltas. Si cambias de carril, se mantiene la cantidad de vueltas y se actualizan los metros.

En **Por km**, toca un atajo de 1, 2, 3, 5 o 10 km y edita el número en **Distancia total**. También puedes escribir directamente, elegir **Ruedas** o ajustar la distancia con **−** y **+** en pasos de 100 m o 1 km. Puedes ingresar de 0.001 a 100 km con hasta cuatro decimales. Debajo verás cuántas vueltas completas y cuántos metros adicionales necesitas recorrer en el carril elegido.

La tarjeta sobre el mapa reúne el carril, la distancia, las vueltas, el ritmo y los tiempos. Para correr 7 km en el carril medio, da 19 vueltas de 357 m y corre 217 m más. A 3:30 min/km tardarás cerca de 1:15 por vuelta y 24:30 en total. En series, las vueltas y el tramo adicional corresponden a una repetición. El total de carrera excluye las caminatas.

Toca **Ver salida y meta** y arrastra la etiqueta verde hasta el punto donde quieras salir. Al soltarla, el navegador guarda la posición para la próxima vez que abras la app. Al cambiar de carril, la salida se ajusta al punto más cercano del nuevo carril. Para una carrera de cinco vueltas, sales y terminas en el mismo lugar. Recorres 1,750 m en el interior, 1,785 m en el medio o 1,820 m en el exterior. **Parciales** muestra la distancia y el tiempo acumulados al final de cada vuelta.

Para correr intervalos, toca **Series en metros**. El resumen indica los metros totales de carrera, las vueltas por repetición y la ubicación de la primera meta. **Ver salida y meta** abre la primera repetición. Usa las flechas del mapa para ver las siguientes.

### Consultar tablas de pista

En **Entrenamiento**, abre **Tablas**. La primera pregunta es **¿Cuántas vueltas doy?**. Escribe los metros o toca un atajo y elige tu carril. Justo debajo verás cuántas vueltas dar y cuántos metros correr después de volver a pasar por la salida. Toca la pregunta para cambiar de consulta.

| Consulta | Para qué sirve |
| --- | --- |
| Distancia y vueltas | Convierte kilómetros o metros en vueltas y tramo final. Si contaste las vueltas, consulta cuántos metros recorriste. Con **¿Cuánto alcanzo a correr?** puedes estimar un recorrido según el tiempo disponible y fijar después la distancia a repetir. |
| Ritmo y cronómetro | Calcula el tiempo por vuelta para un ritmo o deduce el ritmo a partir de una vuelta cronometrada. Elige la distancia para ver las vueltas y los metros finales de cada carril. |
| Tiempo objetivo | Escribe los metros de una repetición y el tiempo total que quieres hacer. Verás cuánto debe marcar el cronómetro al terminar cada vuelta y al llegar a la meta. |
| Series en metros | Compara las distancias de tus series. Para cada una verás cuántas vueltas dar, cuántos metros más correr y cuánto tardarás. |

Los 16 atajos incluyen las 15 distancias de series de **Entrenamiento** y una vuelta del carril seleccionado. Si cambias de carril, la distancia que elegiste sigue igual. La app vuelve a calcular las vueltas y los metros que faltan.

Toca un atajo y cambia el número con **−**, **+**, **Ruedas** o el teclado. En el carril medio, una serie de 400 m equivale a una vuelta de 357 m y 43 m más. A 5:00 min/km, cada repetición dura 2 minutos. En **Tiempo objetivo**, escribe **400** en metros y **2:00** en tiempo. Deja correr el cronómetro. Al terminar la vuelta debe marcar 1 min 47.1 s. Esos últimos 43 m completan los 400 m.

Toca **Ver por intervalos** para elegir cada cuántos metros quieres una fila y hasta dónde quieres correr. La tabla conserva la distancia seleccionada. Empieza con una fila cada 100 m hasta 2 km y se amplía si tu distancia es mayor. Puedes introducir intervalos de 10 m en adelante y distancias de hasta 10 km. Si eliges cada 250 m hasta 1,100 m, después de la fila de 1,000 m aparece la de 1,100 m. **Buscar una distancia exacta** agrega esa fila sin cambiar las demás.

En **Comparar distancias y ritmos**, abre **Ajustar filas y columnas** para elegir cuántos metros se suman en cada columna y cuántos segundos por kilómetro separan dos filas. Las tablas usan ritmos de **4:00 a 10:00 min/km**. Los controles de Entrenamiento admiten otros valores.

Si buscas 5:37 min/km con intervalos de cinco segundos, aparece entre 5:35 y 5:40. Toca una fila para resaltarla. En una tabla con varios carriles, toca la columna de tu carril. Puedes arrastrar la selección desde la primera columna o desde la fila marcada. Desliza sobre las demás celdas para recorrer la tabla. Con teclado, usa las flechas para seleccionar, Inicio y Fin para ir a los extremos y Tab para salir.

Cuando quieras usar el resultado, pulsa **Ver en la pista**. Por ejemplo, selecciona **6,069 m** en la fila 17 del carril medio para cargar 17 vueltas. Las 28 vueltas de los carriles interior y medio se cargan por distancia en **Por km**.

La app recuerda la última consulta, el carril, los ajustes y la fila elegida. **Guardar** conserva esa combinación en Favoritos. **Compartir** crea un enlace a la consulta. La tabla se calcula en el navegador y solo se agrega un entrenamiento al historial cuando eliges un resultado.

### Ingresar valores en el celular

En **Entrenamiento**, **Pace** y **Tu marca** de **Tiempos**, toca un número editable para abrir el selector. En **Ruedas** puedes deslizar cada columna o tocar un número. Con el mouse puedes girar la rueda sobre una columna o arrastrar los números. En **Manual** escribe con el teclado o ajusta el valor con **−** y **+**. Mantén pulsado el botón para repetir el ajuste. Por ejemplo, para un ritmo de 5:30 min/km escribe `530`.

Puedes cambiar de modo antes de confirmar y ver el valor que se aplicará. **Aceptar** actualiza el cálculo y recuerda el modo elegido hasta que recargues la página. **Cancelar** descarta los cambios. En la calculadora, usa **Manual** para distancias desde 100 km, tiempos desde 100 horas o ritmos desde 100 min/km.

## Leer los parciales

En **Series en metros**, elige el carril, la distancia por repetición y el ritmo. Una **repetición** es el intervalo completo de entrenamiento. Una **vuelta** es un circuito del carril elegido. El resumen muestra el ritmo, el tiempo por repetición y el tiempo por vuelta. Debajo aparecen la distancia total y el tiempo de carrera. Si la repetición es más corta que una vuelta, **≈** indica cuánto tardarías en completar la vuelta al mismo ritmo.

El ritmo se expresa en **min/km** y los tiempos del cronómetro en **min:seg**. Por ejemplo, a 2:39 min/km, los 2,000 m se completan en **5 min 18 s**. El cronómetro marca **5:18**. En el carril exterior, cada vuelta de 364 m toma **57.9 s** a ese ritmo.

La pestaña **Entrenamiento** incluye el ejemplo de **2 × 1,000 m a 3:30 min/km** en el carril interior. Son 7 minutos de carrera en total. **Restablecer** recupera el ejemplo y conserva las referencias físicas de la pista.

Para correr 1,000 m necesitas dos vueltas completas y un tramo final que cambia con el carril. Ese tramo mide 300 m en el interior, 286 m en el medio y 272 m en el exterior. Los botones de los tres carriles muestran la comparación antes de elegir.

En el interior, estos son los pasos de cada repetición.

| Distancia | Tramo | Parcial | Cronómetro |
| --- | --- | --- | --- |
| 350 m | 350 m | 1:13.5 | 1:13.5 |
| 700 m | 350 m | 1:13.5 | 2:27 |
| 1,000 m | 300 m | 1:03 | 3:30 |

**Parcial** indica cuánto debe durar ese tramo. **Cronómetro** es lo que debes ver en el cronómetro al pasar por esa distancia. Reinicia el cronómetro al comenzar cada repetición. Los tiempos se calculan con la precisión original y se redondean a décimas al mostrarlos. Si el intervalo mide menos de una vuelta, la tabla señala cada 100 m y el tramo final. Hasta 100 m muestra solo el tiempo de meta.

### Calcular el pace

En tu primera visita se abre **Pace** con el tema **ACTITÚ**. La calculadora muestra el ritmo de una repetición del ejemplo, 1 km en 3:30. Al volver se recuperan tu última vista guardada y el tema elegido.

En **Pace**, elige qué quieres calcular con las pestañas **Distancia**, **Pace** y **Tiempo**. Edita los otros dos datos y verás el resultado en la tarjeta de color. Las tres pestañas comparten el mismo cálculo.

Por ejemplo, en **Tiempo** escribe 5 km y 5:00 min/km para obtener 25:00. Cambia a **Distancia** y ajusta el tiempo a 30:00. El resultado será 6 km. Al pasar a **Pace** verás esos 6 km y los 30:00 que acabas de ingresar.

La distancia se expresa en kilómetros. Por ejemplo, 0.4 km en 1:30 equivalen a 3:45 min/km. Para el tiempo puedes escribir `25:00`, `2500` o `1:30:00`. Los atajos de 21K y 42K corresponden a 21.0975 y 42.195 km.

Los botones **−** y **+** ajustan la distancia en pasos de 100 m o 1 km, el tiempo en pasos de 1 s o 1 min y el pace en pasos de 1 o 10 s por kilómetro. Mantén pulsado un botón para repetir el ajuste. Con el teclado, usa las flechas arriba y abajo para el paso corto o combínalas con Mayús para el paso largo.

La calculadora muestra los resultados de tiempo y ritmo al segundo más cercano. Por ejemplo, 2 km en 5:39 dan 2:50 min/km en pantalla. El cálculo conserva los 169.5 s por kilómetro para que recuperes 5:39 al cambiar el dato que buscas.

**Calcular pace** en Entrenamiento carga la distancia y el tiempo de una repetición. En la vista por kilómetro carga el recorrido completo. El cálculo deja intacto el entrenamiento. Al abrir la pestaña **Pace** recuperas tu último cálculo. Al compartirlo, el enlace incluye únicamente los datos de la calculadora.

### Proyectar tiempos de carrera

Toca la **ⓘ** de un campo o fila para ver qué significa, cómo se calcula y cómo leer el resultado con los datos en pantalla. La ayuda se abre sin cambiar la marca, la meta ni las distancias fijadas. Dentro de la ayuda, toca **Todos los temas** para buscar un término en la guía. Cierra con la cruz o con Escape para volver a la misma fila.

En **Tiempos**, toca **Distancia**, **Meta**, **Tiempo** o **Ritmo** para abrir el selector. Elige **Ruedas** o **Manual** y pulsa **Aceptar** para actualizar la proyección y la tabla. Los botones **−** y **+** de la pantalla principal aplican el cambio al instante. Por ejemplo, 5 km en 25:00 equivalen a 5:00 min/km. Para 10 km, McMillan estima 51:55, Daniels 51:53 y Riegel 52:07.

En **Tu marca**, **Distancia** es lo que ya corriste y **Meta** es lo que te gustaría correr. **Tiempo** es la duración total y **Ritmo** es lo que tardas en promedio por kilómetro. Al escribir otra distancia se conserva el último dato editado, tiempo o ritmo.

Si aún no tienes una marca, toca un atajo. Cada botón carga su distancia y su tiempo de referencia. Puedes editarlos y volver a tocar el botón para recuperar el promedio. Al entrar por primera vez se usa 5K. Si ya guardaste una marca, se conserva.

| Atajo | Tiempo de referencia | Fuente |
| --- | --- | --- |
| 1K | 5:39 | [Ritmo global de entrenamiento de usuarios de Garmin, publicado por Runner’s World](https://www.runnersworld.com/uk/training/a69859111/average-1km-run-time/) |
| 5K | 33:28 | [Runbundle, 5 km](https://runbundle.com/stats/average-race-times/5k/) |
| 10K | 1:06:26 | [Runbundle, 10 km](https://runbundle.com/stats/average-race-times/10k) |
| 21K | 2:13:52 | [Runbundle, medio maratón](https://runbundle.com/stats/average-race-times/half-marathon) |
| 42K | 4:43:37 | [Runbundle, maratón](https://runbundle.com/stats/average-race-times/marathon) |

Runbundle calcula estos promedios con marcas registradas por corredores de distintos países. Se usaron las cifras de septiembre de 2026. La referencia de 1K corresponde al ritmo de entrenamiento por kilómetro. Todas las cifras vienen incluidas en la app.

Para elegir la meta, escribe los kilómetros o toca una distancia de la tabla. Los **Tiempos equivalentes** son estimaciones calculadas a partir de tu marca. Pueden diferir de los promedios de los botones. Cada fila representa una carrera distinta. Los atajos 21K y 42K usan 21.0975 y 42.195 km.

**Resumen** reúne las carreras habituales, tu marca, la meta y las distancias que fijaste con la estrella. Elige **Cada 1 km** o **Cada 5 km** para consultar la tabla hasta 160 km. La selección se recuerda en este navegador. Para otras distancias, escribe los kilómetros en **Meta** y abre **Resumen**.

- **McMillan** es el método inicial. Muestra velocidad crítica, umbral de lactato, ritmo de VO₂ máx., rodajes, fondo, tempo y doble umbral. En **Intervalos**, compara los tiempos y ritmos de crucero, velocidad y sprint. Cambia entre **Fondista** y **Velocista** para ver los dos perfiles de velocidad y sprint.
- **Daniels** calcula el VDOT y busca el tiempo equivalente para cada distancia. En **Opciones de cálculo** también aparece la proyección original a velocidad constante del 100 % del VDOT. Puedes introducir otro VDOT para consultar sus ritmos de entrenamiento. Deja el campo vacío para seguir tu marca.
- **Riegel** usa el tiempo de partida multiplicado por la razón entre distancias elevada a 1.06. Solo estima tiempos y ritmos de carrera.

**Frecuencia cardiaca** compara zonas por frecuencia máxima y de reserva. Escribe la edad y el pulso en reposo. Si dejas vacía la máxima, se usa el promedio de ocho fórmulas. **Convertir ritmo y velocidad** usa el ritmo de tu marca o el valor que introduzcas en min/km, km/h, min/mi o mph. Los ritmos estimados se muestran en min/km salvo que elijas min/mi en **Opciones de cálculo**.

El navegador conserva la última marca válida, la meta y el método. **Guardar** también recuerda la unidad de ritmo, el intervalo de la tabla y las distancias fijadas. Con McMillan conserva el perfil y el modelo. Con Daniels conserva el VDOT manual. La edad, el pulso y el conversor permanecen aparte, así que abrir un favorito no cambia esos datos.

Los enlaces y **Recientes** incluyen solo la marca, la meta y el método con su modelo. Al guardar una proyección desde **Recientes**, se usan los ajustes actuales de la tabla.

#### Fórmulas y límites

La biblioteca local en `vendor/running-formulas/` se carga al abrir **Tiempos**. Usa JavaScript nativo y datos estáticos. No requiere Python, un servidor MCP, cuentas ni servicios de cálculo.

- La aproximación independiente de McMillan usa por defecto los [factores de RunCalc](https://github.com/jrc-exp/runcalc/blob/052fe7e5582c219b88fb779f2dbb4b8d30b76a8d/app/model-data.ts) normalizados a 5 km. Para otras distancias se ajusta la prueba más cercana con Riegel.
- **Opciones de cálculo** permite cambiar a **Modelo por distancia**. Usa los polinomios de [running-formulas-mcp](https://github.com/st3v/running-formulas-mcp/tree/e5c2ee2323a53716adfe1af438b2aa7e90ddf5f8/src/running_formulas_mcp/formulas) para 34 marcas de referencia. `models.js` contiene los coeficientes numéricos de `mcmillan.pkl`. La [licencia MIT](vendor/running-formulas/LICENSE) cubre esas fórmulas y datos.
- La marca admite de 0.4 a 160.9344 km y ritmos de 1:00 a 20:00 min/km. La meta admite desde 0.1 km. Las proyecciones son estimaciones. La app omite rangos invertidos, valores no positivos y proyecciones polinómicas que difieren por más de un factor de dos de la estimación por equivalencias.

### Otras vistas

En **Entrenamiento**, elige **Por km** para planear una carrera continua al mismo ritmo. La tabla se calcula desde la salida hasta el final de la distancia elegida.

**Ritmos** ofrece dos tablas de referencia según tu marca de 10 km, de 40 o de 52–53 minutos. Cada una conserva los tiempos, los ritmos y las zonas de frecuencia cardiaca de su ficha. Consultarla deja intactos tus datos de la calculadora. Al compartir desde esta pestaña, el enlace lleva solo la referencia elegida.

En celular, toca **Mapa** en el encabezado de los controles para ver la pista. El resumen permanece visible al desplazarte. Toca **Editar** para regresar a los campos, corrige el dato y pulsa **Mapa** para ver el cambio. **Parciales** junto al objetivo lleva a la tabla.

### Volver a un cálculo

Abre **Historial** en la barra superior para ver los últimos ocho cálculos en **Recientes**. Toca **Guardar** junto al título de cualquier vista para conservar la selección en **Favoritos**. Abre **Favoritos** en la barra superior y toca una fila para recuperarla. La estrella añade o quita un favorito, también desde **Recientes**.

Si guardas 5 km y cambias a 7.5 km, el botón vuelve a decir **Guardar**. Puedes guardar las dos distancias. Al volver a 5 km con el mismo carril, salida, ritmo y marcas del mapa, verás **Guardado**. Tocar la estrella llena quita solo esa configuración.

En **Pace**, elegir qué quieres calcular forma parte del favorito. Puedes guardar por separado el tiempo y el ritmo de una misma carrera. En **Series en metros** se recupera también el formato del tiempo. Abrir **Vueltas seguidas** conserva la distancia y las repeticiones de tus series.

Los favoritos se guardan solo en este navegador. Se conservan al borrar el historial de la app y quedan fuera de los enlaces compartidos. Si borras los datos del sitio en tu navegador, también se borran los favoritos.

Cuando ya hay un cálculo anterior, aparecen dos accesos al final de los controles. El resumen fijo muestra solo el entrenamiento actual.

- **Anterior** intercambia el cálculo actual y el anterior con un toque. Sirve para alternar entre dos ritmos mientras estás en la pista.
- **Recientes** muestra hasta ocho cálculos anteriores. Cada fila destaca el ritmo o el tiempo que escribiste y muestra su equivalencia. Al tocarla recuperas la distancia, las repeticiones, el objetivo, el carril, la salida y la opción de caminata. También puedes recuperar una carrera continua.

La app agrupa los ajustes rápidos y conserva la calibración actual. El historial se guarda en este navegador y queda fuera de los enlaces compartidos. **Borrar historial** conserva el cálculo abierto.

El selector con la paleta de colores permite elegir **ACTITÚ**, **Blanco** u **Oscuro**. ACTITÚ usa un fondo rosa y negro con letras a mano y es el tema inicial si no tienes una elección guardada. La preferencia se guarda solo en ese navegador y queda fuera del enlace compartido.

## Ejecutar localmente

Desde esta carpeta:

    npm start

Abre http://127.0.0.1:4187. También puedes ejecutar directamente:

    python3 -m http.server 4187 --bind 127.0.0.1

Usa un servidor HTTP: los módulos JavaScript no se cargan correctamente al abrir el archivo mediante file://.

## Configurar el entrenamiento

- Ajusta **Repeticiones** entre 1 y 50 con los botones o el teclado. En pantallas grandes, el deslizador abarca de 1 a 30. Al cambiar la distancia o el carril se conserva el número de repeticiones.
- En **Metros por repetición**, usa − y + para ajustar de 50 en 50 m o escribe de 1 a 10,000 m con hasta un decimal. Las flechas ajustan 1 m y con Shift ajustan 10 m. El deslizador suma o resta hasta 100 m y vuelve al centro al soltarlo.
- **Atajos** reúne las distancias de 100, 150, 200, 300, 400, 500, 600, 800, 1,000, 1,200, 1,600, 2,000, 2,500, 3,000 y 4,000 m. El botón con la flecha circular corresponde a una vuelta del carril seleccionado. Las longitudes medidas son 350 m en el interior, 357 m en el medio y 364 m en el exterior.
- En **Ritmo objetivo** y **Tiempo por repetición**, toca **−** o **+** para ajustar un segundo. Los botones exteriores ajustan 10 s/km o un minuto por repetición. Mantén pulsado para repetir. Las flechas arriba y abajo también funcionan, con Mayús para el paso largo. El último dato editado se mantiene al cambiar los metros.
- Puedes escribir `530` para obtener `5:30` o dejar `5:` para obtener `5:00`. En **Tiempo por repetición**, `90` y `130` equivalen a `1:30` en formato **min:seg**. Elige **Segundos** para introducir cantidades como `300` y obtener cinco minutos. Cambiar el formato conserva la duración.
- **Animar recorrido** o **Animar todo** mueve al corredor por las repeticiones. Puedes pausar, continuar o volver a animar. Cambiar metros, cantidad, carril o salida reinicia la simulación. La carrera siempre va en sentido antihorario.
- **Compartir** copia el enlace del entrenamiento, con el ritmo, el carril, la salida y las referencias. Las sesiones antiguas conservan sus datos originales.

Por ejemplo, 200 m en 40 s equivalen a 3:20 min/km. Cuatro repeticiones suman 2:40 de carrera. A 5:30 min/km, los mismos 200 m toman 1:06.

### Optimizar la ruta

Al principio sales de la meta anterior. Con dos o más repeticiones puedes activar **Optimizar ruta**. En una sesión nueva, **Automática** compara la serie completa. Busca reutilizar puntos de salida y meta con poca caminata.

Al activar la opción, el mapa muestra la primera repetición que requiere caminar. El resumen indica el total a pie y cómo llegar a esa salida. Toca **Ver en mapa** para localizar el tramo amarillo. Si el recorrido se conserva, **Ruta sin cambios** explica el motivo.

En el carril medio de 357 m, **6 × 600 m** usa tres salidas. Las tres primeras repeticiones suman 1,800 m, cinco vueltas más 15 m. Basta una caminata de 15 m entre la tercera y la cuarta para repetir las mismas salidas. En **3 × 100 m**, la app conserva las tres salidas y evita caminar.

Activa **Limitar caminata por descanso** si quieres fijar un tope. El control empieza en la caminata más larga de la ruta sugerida, redondeada hacia arriba al metro entero. Con 0 m siempre sales desde la última meta. Al quitar el límite, la app vuelve a comparar las opciones. El mapa muestra las indicaciones. Los parciales y el cronómetro solo cuentan la carrera.

#### Cómo compara las rutas automáticas

1. La primera opción es continuar sin caminar. Para cada tamaño de grupo `k` que permita repetir una salida, calcula qué distancia separa la meta de la primera salida. Si el carril mide `L` y corres `D` por repetición, el ajuste es `redondear(k × D / L) × L − k × D`. La app cuenta solo descansos entre repeticiones.
2. Intenta cerrar cada grupo con una caminata. Si excede el tope, prueba repartirla entre los últimos descansos del grupo o en partes iguales. Si el grupo completo supera el límite combinado, descarta esa opción. El cálculo usa décimas de metro. Una vuelta exacta permite volver a la misma salida sin caminar.
3. Cada propuesta suma los metros a pie y asigna un costo a los puntos que hay que recordar. Si `S` cuenta las salidas distintas y `M` todas las marcas distintas de salida y meta, la puntuación es `metros a pie + min(L/8, D/4) × (S + M/2)`. Gana la puntuación más baja. En un empate se prefiere caminar menos en total y luego tener un descanso más corto a pie.

Esta regla estima la comodidad de un patrón repetible. Para metas distribuidas uniformemente, la distancia media a la más cercana de dos salidas opuestas es `L/8`. El factor `D/4` reduce el peso de las referencias en repeticiones cortas. Son criterios de diseño ajustables. El cálculo compara patrones regulares y no garantiza el mínimo entre todas las secuencias posibles.

#### Estrategias manuales

Las sesiones que ya tenían la optimización activa conservan su estrategia. Puedes cambiarla en **Ruta entre repeticiones**. En las tres estrategias manuales, añadir una vuelta completa a la distancia deja la meta en el mismo punto.

- **Ir a la salida más cercana** compara tu salida inicial con el punto opuesto de la pista. Elige la caminata más corta, hacia adelante o hacia atrás. En caso de empate prefiere la salida inicial.
- **Volver a la salida inicial** busca el camino más corto para repetir el mismo recorrido.
- **Caminar solo hacia adelante** usa la primera de las dos referencias que encuentres en el sentido de carrera.

**Máximo por descanso** es el tope que aceptas caminar. En los modos manuales empieza en **65 m** si aún no has fijado un límite. Si necesitas menos, caminas solo lo necesario. Si lo superas, caminas **0 m** y sales desde la meta anterior. La app sugiere el menor límite en metros enteros que permite la primera caminata bloqueada. Si lo aceptas, recalcula el recorrido. Nunca hay caminata antes de la primera repetición ni después de la última.

#### Ejemplo de 2 × 1,000 m

Con **Ir a la salida más cercana**, completas dos vueltas y un tramo final. Las marcas se miden desde la salida inicial en sentido antihorario, sin calibración adicional.

| Carril | Marca de meta | Caminata mínima a una referencia | Con el tope de 65 m |
| --- | ---: | --- | --- |
| Interior · 350 m | 300 m | 50 m a la salida inicial | Caminas 50 m |
| Medio · 357 m | 286 m | 71 m a la salida inicial | Sales desde la meta |
| Exterior · 364 m | 272 m | 90 m al punto opuesto, en 182 m | Sales desde la meta |

En el exterior, volver a la salida inicial requiere avanzar 92 m. El punto opuesto queda 2 m más cerca. Si eliges **Volver a la salida inicial**, la app calcula los 92 m y vuelve a comprobar tu límite.

#### Cómo se calcula la caminata manual

1. Toma la salida inicial como marca 0. Si la vuelta mide `L`, la repetición empieza en la marca `S` y corres `D` metros, la meta queda en `F = (S + D) mod L`. El resto de la división ubica el punto dentro de la vuelta.
2. Para cada referencia permitida `R`, calcula los metros al avanzar `(R − F) mod L` y al retroceder `(F − R) mod L`. Los restos siempre quedan entre 0 y `L`, sin incluir `L`. Elige el menor recorrido que permita el modo seleccionado.
3. Si la caminata cabe en el máximo, la siguiente salida es `R`. Si lo supera, es `F`. Usa esa nueva salida como `S` para calcular la siguiente meta. Las referencias permanecen fijas durante toda la serie.

En **Ir a la salida más cercana**, cuando las referencias están a media vuelta una de otra, el punto más alejado de ambas queda a **un cuarto de vuelta del carril**. Ese valor indica el mayor recorrido que podría hacer falta para llegar a una referencia desde cualquier meta.

| Carril | Mayor caminata mínima posible | Tope entero que cubre cualquier meta |
| --- | ---: | ---: |
| Interior · 350 m | 87.5 m | 88 m |
| Medio · 357 m | 89.25 m | 90 m |
| Exterior · 364 m | 91 m | 91 m |

Si calibras el carril, el punto opuesto del dibujo puede quedar a una distancia `A` distinta de `L/2`. En ese caso, el mayor recorrido mínimo es `max(A, L − A) / 2`. Si solo avanzas, el máximo del control cubre el arco más largo. Si vuelves siempre a la salida inicial, cubre media vuelta. El control redondea estos límites hacia arriba a metros enteros.

#### Más ejemplos en el carril medio de 357 m

Con la salida más cercana y un límite de 65 m, la distancia total incluye lo que corres y lo que caminas.

| Carrera | Caminata entre repeticiones | Distancia total |
| --- | --- | --- |
| 1 × 100 m | Ninguna | 100 m |
| 2 × 150 m | 28.5 m | 328.5 m |
| 2 × 200 m | 21.5 m | 421.5 m |
| 2 × 300 m | 57 m | 657 m |
| 4 × 100 m | 21.5 m antes de la tercera repetición | 421.5 m |

En **4 × 100 m**, la primera meta queda en la marca de 100 m. Como 78.5 m superan el tope, la segunda salida queda ahí mismo. La segunda meta queda en 200 m y ahora basta con retroceder 21.5 m hasta la marca de 178.5 m. Por eso dos descansos consecutivos pueden tener caminatas distintas.

En el carril interior de 350 m, **3 × 1,000 m** con optimización incluye dos caminatas de 50 m. Corres 3,000 m y caminas 100 m entre repeticiones. El trayecto total suma 3,100 m.

Si sales de la esquina superior izquierda del mismo carril y corres 200 m, retrocedes 25 m para empezar la segunda repetición en la esquina inferior derecha. Si mueves la salida a una curva, la segunda empieza en la curva contraria. Las distancias se cuentan desde el corredor. Si calibraste el carril con varias mediciones, la calculadora usa esas medidas para convertir la posición en metros.

El mapa solo señala las salidas y llegadas que usas. La línea amarilla punteada indica la caminata hacia la salida de la repetición seleccionada. **Animar todo** sigue las repeticiones en orden. Las caminatas se suman al trayecto total y se excluyen del tiempo y los metros de carrera. Desactiva **Optimizar ruta** para recuperar el recorrido continuo.

## Mapa interactivo

El plano toma como referencia la [vista satelital del Deportivo Benito Juárez](https://www.google.com/maps/@19.3716825,-99.1597265,186m/data=!3m1!1e3). Las rectas se inclinan 10.1° hacia el este respecto al norte. El plano usa la misma escala para los carriles, los bordes y la cancha.

El rectángulo de juego mide aproximadamente 90.4 × 59.7 m dentro de la superficie azul de 94 × 63 m. La cancha queda unos 1.1 m al sur del centro de la pista. Las cuatro cubiertas del lado derecho, la cubierta curva al sur, las bancas y las porterías ayudan a ubicar la salida y la meta. Se omiten los árboles para mantener los bordes visibles.

La salida predeterminada está en la esquina superior izquierda, donde se unen la recta y la curva. La etiqueta verde indica cuánto tarda cada vuelta. Si la repetición mide una vuelta o menos, indica 0 s y las marcas visibles muestran el tiempo de paso. La bandera naranja muestra la distancia, las vueltas completas, el tramo final y el tiempo de esa repetición. Por ejemplo, si corres 1,000 m en el exterior a 4:39 min/km, verás **Meta · 1,000 m**, **2 vueltas + 272 m** y **Tiempo 4 min 39 s**. Si corres menos de una vuelta, verás la distancia y el tiempo. Al tocar el mapa no aparece un contorno. El uso con teclado mantiene visible el foco de cada control.

La franja **Tiempo acumulado** bajo la pista muestra lo que debe marcar el cronómetro al pasar por cada distancia. A 3:26 min/km, por ejemplo, debes ver 1:12.1 a los 350 m y 2:24.2 a los 700 m. En distancias cortas muestra los pasos cada 100 m. Deslízala para consultar más tiempos. Durante la simulación se resalta el siguiente paso y el reloj se reinicia en cada repetición. Las caminatas quedan fuera del reloj.

Arrastra la etiqueta verde o su punto en cualquier repetición para mover el recorrido completo. Al soltar se conserva la nueva salida. Cancelar el arrastre recupera la anterior. También admite flechas de teclado, Shift para pasos de 10 m, Home para el punto 0 calibrado y End para el final de esa vuelta.

Cuando hay varias repeticiones, las flechas y el selector sobre el mapa permiten consultar la salida, la llegada y la caminata de cada una. **Todas las repeticiones** muestra el conjunto. Selecciona un círculo para ver su detalle. Si varias repeticiones coinciden, el selector permite abrir cualquiera de ellas. Las marcas opcionales cada 50 m se cuentan desde la salida de la repetición elegida, en sentido antihorario. En la vista general y en **Por km** se cuentan desde la salida inicial.

**Opciones del mapa** reúne las marcas cada 50 m y la calibración física. La ampliación conserva el tamaño de los círculos y recuadra la pista.

### Explorar kilómetros

**Por km** muestra un recorrido continuo desde la salida elegida. El deslizador permite inspeccionar cualquier metro. La etiqueta indica dónde termina el kilómetro en curso, cuántas vueltas habrás dado y el tiempo acumulado. Toca una marca para saltar a ese kilómetro. Si terminas entre dos kilómetros, la M señala la meta. Cuando coinciden varias marcas, toca el mismo punto para recorrerlas.

La reproducción es una simulación acelerada de 1 km cada 5 segundos, con pausa y repetición. No usa GPS ni representa la posición real del corredor.

Ejemplo en carril medio, desde la referencia 0 y en sentido antihorario: los kilómetros 1 a 5 terminan en 286, 215, 144, 73 y 2 m, respectivamente.

## Estructura y diseño

La app usa una separación básica de modelo, vista y modelo de vista.

- `route-optimizer.js` compara patrones de caminata sin depender de Vue ni del navegador. `core.js` construye la sesión y calcula los parciales. `map.js` y `playback.js` calculan posiciones y progreso. `preferences.js` y `persistence.js` validan y conservan los datos. `pace-tables.js` contiene las referencias de ritmo. `pace-calculator.js` convierte distancia, tiempo y ritmo. `value-picker.js` convierte los valores entre las ruedas y la entrada manual.
- `race-calculator.js` valida la marca y formatea los resultados. `race-guide.js` reúne las explicaciones y el buscador de la guía. `race-table.js` genera el resumen y las tablas por kilómetro. `race-planner.js` conecta la biblioteca de fórmulas con los controles de Tiempos.
- `distance-groups.js` reúne los atajos compartidos por Entrenamiento y Tablas. `table-fields.js` define las unidades, los pasos y la validación de los controles.
- `track-tables.js` valida las consultas y calcula las filas sin depender de Vue. `table-planner.js` gestiona los campos y la navegación. `table-selection.js` permite seleccionar filas y arrastrar la selección con el dedo o el mouse. `planner.js` aplica una celda como un único cambio de entrenamiento.
- `planner.js` expone el estado reactivo, las acciones y los valores calculados de Vue 3. `app.js` monta la vista y coordina las interacciones del navegador y el mapa.
- `site-usage.js` conecta las vistas y acciones de la interfaz con Google Analytics 4 (GA4).
- `recent-workouts.js` agrupa los cambios, valida el historial local y prepara los resúmenes de cada cálculo.
- `favorites.js` crea copias independientes, valida sus campos y genera la clave que usa Favoritos. `race-options.js` normaliza las opciones de Tiempos sin cargar las fórmulas al iniciar la app.
- `index.html` y `styles.css` definen la vista y los temas. `map-presentation.js` y `map-view.js` distribuyen y dibujan las referencias del SVG.
- `vendor/` incluye la distribución de navegador de Vue 3.5.48. `fonts/` incluye Inter y Barlow Condensed. Las licencias se distribuyen junto a los archivos.

La revisión aplicó [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) al contraste, los controles táctiles y la tipografía de los tiempos. El mapa mantiene su fondo oscuro en los tres temas para que los colores de la ruta y las marcas se reconozcan en pista.

### Identidad de los favoritos

Cada vista define los campos que permiten repetir el cálculo. El modelo valida y normaliza esos valores en un orden fijo antes de compararlos. Así, `7,50` y `7.5` representan la misma distancia. En Pace se compara el resultado sin redondear y se incluye la pestaña activa. Las distancias fijadas se ordenan y se eliminan duplicados.

El modelo de vista usa `Set.has()` con la clave completa para decidir si muestra **Guardado**. Al recuperar un favorito crea otra copia para editarla. El almacenamiento local conserva los valores y reconstruye las claves al leerlos. Los favoritos anteriores mantienen los campos que ya tenían y usan los valores predeterminados para los ajustes que faltan. Recientes agrupa cambios de presentación de un mismo cálculo para evitar filas repetidas.

## Precisión de las referencias

El cálculo usa la longitud de cada carril. Por ejemplo, 400 m equivalen a una vuelta más 50, 43 o 36 m, respectivamente.

Las vueltas de 350, 357 y 364 m se midieron a mano. El plano estima los contornos a partir de la vista satelital. Los árboles y las sombras ocultan tramos, por lo que las posiciones entre marcas físicas siguen siendo aproximadas.

| Contorno | Medición en Maps, largo × ancho | Ajuste geométrico, largo × ancho |
| --- | --- | --- |
| Exterior | 135.67 × 89.40 m | 135.85 × 88.60 m |
| Interior | 127.83 × 80.09 m | 127.46 × 80.21 m |

Para ajustar las rectas y las curvas se usaron 35 puntos visibles del borde exterior y 31 del interior. Tras rotar los puntos al eje de la pista, su distancia al segmento central es `hypot(x, max(0, |y| − S/2))`. Se ajustó una longitud de recta común `S ≈ 47.25 m` y dos radios. La desviación cuadrática media del contorno final respecto a esos puntos es de unos 0.54 m. Solo describe el ajuste a la imagen. La precisión en el terreno depende de las mediciones físicas.

Para cada longitud de vuelta `L`, el radio del carril es `(L − 2S) / (2π)`. Los tres radios son aproximadamente 40.66, 41.78 y 42.89 m. La separación entre sus ejes es de 1.11 m. Al reservar medio carril a cada lado, el borde interior tiene un radio de 40.11 m y queda una franja exterior estimada de 0.85 m hasta el radio de 44.30 m.

Se conservan las referencias físicas registradas y la posición de las salidas que hayas desplazado. Los orígenes predeterminados sin medir se ajustan a la esquina superior izquierda.

Para afinar el esquema de cada carril:

1. Abre **Ajustar referencias físicas del carril**.
2. Registra el punto 0 en su ubicación visual correspondiente.
3. Añade referencias que hayas medido físicamente desde ese punto, siempre antihorario.
4. Mantén su orden. La aplicación interpola entre referencias; solo los puntos registrados coinciden directamente con una marca física conocida.

Las referencias se guardan por carril y se incluyen al compartir. Cambiar el punto 0 requiere volver a registrar las demás referencias de ese carril.

Para entrenamiento en sitio, coloca marcas físicas verificadas y mantén la trayectoria usada al medir. El esquema ayuda a planear y reconocer la secuencia; no sustituye esas mediciones.

## Publicar en GitHub Pages

Todos los recursos usan rutas relativas y funcionan en un sitio de proyecto. Incluye las carpetas `fonts/` y `vendor/` al publicar.

Publica estos archivos en la rama main del repositorio. En **Settings → Pages**, elige **Deploy from a branch**, rama **main**, carpeta **/(root)**. El archivo .nojekyll evita procesar el sitio como Jekyll.

Repositorio: https://github.com/mr-gilberto/runningpistabenitojuarez

Sitio: https://mr-gilberto.github.io/runningpistabenitojuarez/

### Google Analytics 4

La propiedad [Pista BJ](https://analytics.google.com/analytics/web/#/a8107511p571005576/reports/intelligenthome) usa el flujo web `G-BTNKDZF30F`. La etiqueta de Google `GTM-MV5QHGDF` solo se carga en el sitio de GitHub Pages indicado arriba. Para desactivar la medición, deja vacío `TAG_ID` en `site-usage.js` y publica los cambios.

La app envía un evento `page_view` al abrirse y otro al cambiar de pestaña. En GA4, usa el título de página para distinguir Entrenamiento, Por kilómetro, Tablas, Ritmos, Pace y Tiempos. La medición mejorada está desactivada para evitar [vistas duplicadas](https://developers.google.com/analytics/devguides/collection/ga4/views) cuando la app actualiza el historial del navegador.

Los eventos `view_map` y `view_splits` registran el uso de los accesos al mapa y los parciales. `start_simulation` cuenta cada inicio desde cero y `share` registra una copia exitosa al portapapeles. La app envía la URL base del sitio y omite los parámetros y el fragmento que contiene el entrenamiento compartido.

## Verificación

Con Node.js 18 o posterior:

    npm test

Las pruebas incluyen los parciales por carril, la fracción final, las vueltas exactas, el cambio de vista, la validación de borradores y los enlaces guardados. También cubren las tres longitudes, continuidad entre series, recuperación, sentido inverso, ritmo y tiempo, validación e identificación del campo incorrecto, vueltas completas, calibración circular, coincidencias de puntos, kilómetros, distribución de etiquetas en móvil y escritorio, y recuperación y validación de preferencias.

La revisión de interfaz en Chrome usó contextos aislados para conservar los datos del usuario. Cubrió arrastre con ratón y entrada táctil emulada, los tres carriles, teclado, campos vacíos, límites hasta 10 km por repetición, recarga, enlaces compartidos, consulta de ritmo y exploración de kilómetros. No requiere backend para probar estas rutas.

La matriz de cálculo contrasta 3,240 sesiones con una fórmula acumulada independiente: tres carriles, ambos sentidos, tres recuperaciones, salidas desplazadas, doce distancias y cinco objetivos por ritmo o segundos. El tiempo total suma solo el esfuerzo de las series; no incluye descansos ni el regreso a la salida. Las pruebas de persistencia comprueban que un fallo de almacenamiento conserva el enlace compartido y que los ajustes inactivos no se pierden al guardar.

Las pruebas de repeticiones comprueban N × distancia, las posiciones de cada inicio y llegada en los tres carriles y la conservación de N al cambiar metros. Las pruebas de optimización verifican el modo automático, las tres estrategias manuales, el límite de cada caminata, ambas referencias, los empates y las salidas desplazadas. Un cálculo independiente en decímetros revisa 535,500 repeticiones al combinar todas las posiciones posibles de cada carril con 50 repeticiones. Las pruebas de animación comprueban las transiciones entre caminata y carrera, las pausas y la parada exacta en la meta.
