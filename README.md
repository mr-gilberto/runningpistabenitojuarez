# Pista BJ

Calculadora visual de series para la pista Benito Juárez, CDMX. Aplicación estática en HTML, CSS y JavaScript, sin dependencias de ejecución, cuentas ni backend.

## Ejecutar localmente

Desde esta carpeta:

    npm start

Abre http://127.0.0.1:4187. También puedes ejecutar directamente:

    python3 -m http.server 4187 --bind 127.0.0.1

Usa un servidor HTTP: los módulos JavaScript no se cargan correctamente al abrir el archivo mediante file://.

## Entrenamientos

- **Mis series** es la vista inicial al abrir la aplicación, también al volver a una sesión guardada. Los enlaces compartidos abren la vista que incluyen.
- **Una distancia** permite elegir 100, 200, 300, 400, 600, 800 o 1,000 m y sumar o quitar series con botones grandes de **− / cantidad / +**. **Otra** permite escribir otros metros. Cada serie continúa desde la llegada anterior, sin configurar ritmo ni descansos. El carril elegido determina dónde acaba cada repetición. La cantidad admite entre 1 y 50 y se guarda junto con la distancia.
- Al volver, recupera la distancia, carril, salida, marcas cada 50 m, filtro de puntos y distancia del explorador por kilómetros. Las tres últimas distancias personalizadas quedan como botones. Se guarda en el mismo navegador, sin cuentas.
- Consultar una distancia no modifica los bloques del entrenamiento guardado. El carril y la salida se comparten entre las vistas.
- **Mis series** conserva el entrenamiento completo. Cuando tiene una sola distancia, muestra los mismos botones de metros que **Una distancia** y un contador de series con **− / cantidad / +**, sin abrir el editor. Cambiar metros conserva las repeticiones, el ritmo y la recuperación. **+** selecciona la nueva última serie; **−** conserva una selección disponible. El contador admite entre 1 y 50 series y también permite escribir la cantidad.
- **Añadir otra distancia** combina grupos directamente junto al mapa. Cada grupo ofrece botones de metros, contador **− / cantidad / +** y **Quitar**. Estos controles permanecen visibles sin abrir opciones. Al quitar grupos hasta dejar uno, reaparecen los controles compactos de una sola distancia.
- **Opciones** abre recuperación, ritmo, tiempos, ejemplos y salida precisa. Esta sección empieza cerrada. El carril se elige una sola vez, arriba del mapa. En escritorio las opciones quedan al lado del mapa; en móvil, después de la pista.
- **¿Dónde empieza la siguiente serie?** explica las tres recuperaciones con lenguaje directo. Ritmo, tiempo, salida precisa y sentido permanecen en secciones plegables.
- **Ver en la pista** cierra el editor y lleva el foco al mapa; también funciona con Enter. Agregar o quitar grupos mantiene el foco en un campo disponible. Los campos tienen etiquetas propias y los botones del editor miden al menos 44 px de alto.
- Un campo incompleto conserva el último mapa válido y muestra un estado pendiente. Al salir del campo o intentar ver la sesión, el error se asocia al control correspondiente mediante `aria-describedby` y `aria-invalid`. **Revisar dato** abre la sección necesaria y enfoca el campo. Los borradores inválidos no reemplazan la sesión guardada; las consultas de distancia y kilómetros siguen disponibles.
- Carril interior: 350 m. Medio: 357 m. Exterior: 364 m. Longitudes proporcionadas por el usuario, medidas físicamente.
- Bloques editables de repeticiones y distancia. Incluye plantillas de 100, 200, 400, 800 y 1,000 m y una escalera.
- Objetivo por ritmo en min:seg/km o por segundos para cada repetición.
- Recuperación en la llegada, trote de distancia conocida o regreso a la salida inicial.
- Ambos sentidos de carrera. La calibración física se mide en sentido antihorario; las posiciones del entrenamiento siguen el sentido de carrera elegido.
- Selección manual de la serie, persistencia local y enlaces que precargan el entrenamiento y la calibración.
- **Detalle de las series** despliega la tabla y los totales. El objetivo de tiempo de la serie elegida aparece dentro de **Ritmo o tiempo objetivo**, donde se modifica.

## Mapa interactivo

- Carril medio como valor inicial para sesiones nuevas. Las sesiones guardadas conservan el carril elegido.
- Referencia 0 habitual en la curva superior derecha del esquema. La actualización conserva las referencias físicas registradas.
- Pista con dos rectas paralelas largas y dos curvas redondeadas, inclinada como la referencia visual. Conserva tres carriles y flechas de sentido.
- Las dos canchas interiores ayudan a orientarse. Al seleccionar una marca, el detalle identifica la recta o curva y su relación con las canchas.
- **Una distancia** muestra las llegadas de todas sus repeticiones, siempre continuando desde la anterior. **Mis series** muestra todos los grupos y permite cambiar a inicios, ambos extremos o una sola serie, con la recuperación elegida.
- Los círculos de 18 px contienen números ajustados a su tamaño: número de serie en **Mis series** y **Una distancia**, y kilómetro en **Por kilómetro**. Las vueltas y metros del tramo aparecen en el resumen. Por ejemplo, 800 m en el carril medio equivalen a 2 vueltas completas y 86 m por serie. La ampliación conserva el tamaño de los círculos y recuadra la pista.
- Cada serie conserva su color en el mapa, el recorrido resaltado y el botón de la tabla. Se usan ocho colores que se repiten; el número sigue identificando cada serie sin depender del color.
- Los círculos huecos indican salidas y los rellenos, llegadas. La serie elegida muestra ambos extremos incluso si el filtro muestra solo las salidas o las llegadas. El corredor representa la salida inicial de toda la sesión.
- El mapa conserva las demás series al elegir una, usar anterior/siguiente o abrirla desde la tabla. Solo aparece un recuadro de detalle. Las etiquetas muestran metros dentro de una vuelta desde la salida del entrenamiento: por ejemplo, «100 m · Llegada de la serie 1».
- Las coincidencias exactas del mismo tipo se agrupan; «+» indica varias series o kilómetros en ese punto. Salidas y llegadas se mantienen separadas. El detalle conserva todos sus números. Si un círculo queda cerca de otro o de la salida, una línea lo conecta con su posición exacta en la pista.
- La tabla y el resumen usan esa misma distancia relativa, también después de arrastrar el inicio o cambiar el sentido. La posición de calibración sigue disponible en la configuración avanzada.
- Selecciona una etiqueta para consultar todas sus series. En sesiones con más de 16 posiciones, el selector permite acceder a todos los puntos sin saturar el mapa.
- Arrastra la figura del corredor para mover la salida de todo el entrenamiento. También admite flechas de teclado, Shift para pasos de 10 m, Home para el punto 0 calibrado y End para el final de esa vuelta.
- El botón **Inicio habitual** recupera la curva superior derecha sin cambiar la calibración física.
- Flechas de sentido, marcas opcionales cada 50 m y una vista ampliada.
- **Referencias y opciones del mapa** reúne el selector de puntos, las marcas cada 50 m, el regreso al inicio habitual y la calibración física. En la vista de una distancia basta seleccionar la marca de llegada; no se muestra un selector de un solo punto.
- **Compartir vista** incluye la distancia consultada y la vista elegida, además del entrenamiento y las referencias. Los enlaces anteriores siguen funcionando.

### Explorar kilómetros

La vista **Por kilómetro** muestra un recorrido continuo desde la salida elegida. No incorpora descansos, trotes entre series ni regresos a la salida. Es un explorador de distancia separado de la sesión por intervalos.

El deslizador permite inspeccionar cualquier metro. Las etiquetas indican dónde termina cada kilómetro; seleccionarlas coloca el avance exactamente allí.

La reproducción es una simulación acelerada de 1 km cada 5 segundos, con pausa y repetición. No usa GPS ni representa la posición real del corredor.

Ejemplo en carril medio, desde la referencia 0 y en sentido antihorario: los kilómetros 1 a 5 terminan en 286, 215, 144, 73 y 2 m, respectivamente.

El tiempo mostrado es un objetivo calculado. La aplicación no detecta la posición real del corredor ni mide su velocidad.

## Criterio de la revisión visual

La revisión aplicó la skill abierta [frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md): prioridad al mapa, significado en las formas y colores, y controles secundarios fuera del recorrido principal. Se conservaron el sistema visual, las mediciones, la orientación, los datos guardados y las funciones de cálculo. La consulta de referencias en Mobbin no estuvo disponible porque requiere un plan de pago; no se usaron referencias de su catálogo.

## Precisión de las referencias

El cálculo usa la longitud de cada carril. Por ejemplo, 400 m equivalen a una vuelta más 50, 43 o 36 m, respectivamente.

La pista vectorial aproxima la forma y orientación de la referencia mediante rectas y curvas, pero no es un levantamiento topográfico. La longitud total no permite localizar con precisión un punto sobre una imagen o esquema.

Las referencias físicas registradas se conservan al actualizar el dibujo. Los orígenes predeterminados sin medir se ajustan al inicio habitual de la curva superior derecha.

Para afinar el esquema de cada carril:

1. Abre **Ajustar referencias físicas del carril**.
2. Registra el punto 0 en su ubicación visual correspondiente.
3. Añade referencias que hayas medido físicamente desde ese punto, siempre antihorario.
4. Mantén su orden. La aplicación interpola entre referencias; solo los puntos registrados coinciden directamente con una marca física conocida.

Las referencias se guardan por carril y se incluyen al compartir. Cambiar el punto 0 requiere volver a registrar las demás referencias de ese carril.

Para entrenamiento en sitio, coloca marcas físicas verificadas y mantén la trayectoria usada al medir. El esquema ayuda a planear y reconocer la secuencia; no sustituye esas mediciones.

## Publicar en GitHub Pages

Todos los recursos usan rutas relativas; funcionan en un sitio de proyecto.

Publica estos archivos en la rama main del repositorio. En **Settings → Pages**, elige **Deploy from a branch**, rama **main**, carpeta **/(root)**. El archivo .nojekyll evita procesar el sitio como Jekyll.

Repositorio: https://github.com/mr-gilberto/runningpistabenitojuarez

Destino previsto: https://mr-gilberto.github.io/runningpistabenitojuarez/

## Verificación

Con Node.js 18 o posterior:

    npm test

Las pruebas cubren las tres longitudes, continuidad entre series, recuperación, sentido inverso, ritmo y tiempo, validación e identificación del campo incorrecto, vueltas completas, calibración circular, coincidencias de puntos, kilómetros, distribución de etiquetas en móvil y escritorio, y recuperación y validación de preferencias.

La revisión de interfaz se realizó en un origen local separado para conservar la sesión del usuario. Cubrió los controles rápidos en 320 × 844 y 1280 × 800, límites de 1 y 50 series, borradores inválidos y su corrección, distancia personalizada, grupos mixtos, persistencia al recargar y conservación de ritmo y recuperación al cambiar metros. No requiere backend para probar estas rutas.

La matriz de cálculo contrasta 3,240 sesiones con una fórmula acumulada independiente: tres carriles, ambos sentidos, tres recuperaciones, salidas desplazadas, doce distancias y cinco objetivos por ritmo o segundos. El tiempo total suma solo el esfuerzo de las series; no incluye descansos ni el regreso a la salida. Las pruebas de persistencia comprueban que un fallo de almacenamiento conserva el enlace compartido y que los ajustes inactivos no se pierden al guardar.
