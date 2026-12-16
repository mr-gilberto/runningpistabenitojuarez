# Pista BJ

Calculadora visual de vueltas y distancias para la pista Benito Juárez, CDMX. Aplicación estática en HTML, CSS y JavaScript, sin dependencias de ejecución, cuentas ni backend.

## Ejecutar localmente

Desde esta carpeta:

    npm start

Abre http://127.0.0.1:4187. También puedes ejecutar directamente:

    python3 -m http.server 4187 --bind 127.0.0.1

Usa un servidor HTTP: los módulos JavaScript no se cargan correctamente al abrir el archivo mediante file://.

## Calculadora de vueltas

La operación es **N vueltas × metros por vuelta = distancia de carrera**. Aquí «vueltas» indica cuántas veces repites el tramo elegido. El resumen indica dónde terminas el entrenamiento completo, incluso si seleccionas una vuelta intermedia en el mapa.

En **3 × 1,000 m** cada llegada indica **1,000 m corridos** y **2 vueltas completas**. El contador aparece cuando una repetición cubre al menos dos vueltas completas del carril. La vista **Todas las vueltas** muestra los **3,000 m corridos** en total y las vueltas de pista por serie. En el carril interior, cada repetición equivale a 2 vueltas de 350 m más 300 m. Si sales del mismo lugar en cada repetición, terminas 50 m antes de ese lugar.

- Arrastra **Vueltas** o escribe una cantidad entera de 1 a 50. La cantidad se conserva al cambiar metros o carril, al recargar y al compartir.
- Arrastra **Metros por vuelta** desde el centro hacia la izquierda o derecha para restar o sumar hasta 100 m. Al soltar, la perilla vuelve al centro y se conserva el nuevo valor. Puedes repetir el gesto o escribir de 1 a 10,000 m con un decimal. En el campo numérico, las flechas ajustan 1 m y con Shift ajustan 10 m.
- Los atajos incluyen 100, 200, 300, 400, 600, 800 y 1,000 m. El botón con la flecha circular selecciona una vuelta completa al carril actual.
- Carril interior: 350 m. Medio: 357 m. Exterior: 364 m. Longitudes proporcionadas por el usuario, medidas físicamente. El carril determina las posiciones de inicio y llegada de cada tramo.
- La línea del corredor señala el punto inicial en el carril. Cuando la vuelta seleccionada comienza ahí, la etiqueta del corredor muestra el número de vuelta. Si comienza en otro lugar, **Inicio** conserva la referencia original y **Salida** señala dónde arrancar esa vuelta. La llegada se distingue por su etiqueta rellena y muestra la distancia corrida.
- **Animar recorrido** o **Animar todo** mueve al corredor por las N vueltas, con pausa, continuación y repetición. Muestra metros recorridos y vuelta actual, y se detiene en la llegada final. Cambiar metros, cantidad, carril o salida reinicia la simulación. Se corre siempre en sentido antihorario, incluso al abrir un enlace antiguo.
- La tabla de series permanece eliminada. Se conservan los datos de sesiones anteriores para mantener la compatibilidad de sus referencias y enlaces.

### Consultar tiempo y ritmo

Escribe los segundos en **Tiempo por vuelta** para calcular el ritmo por kilómetro. También puedes editar **Ritmo por km** para obtener los segundos por vuelta. Usa `5:30` o `530` en un teclado numérico. El último dato que editaste se mantiene al cambiar los metros. El tiempo de carrera suma las vueltas y excluye la caminata.

Por ejemplo, 200 m en 40 s equivalen a 3:20 min/km. Cuatro repeticiones suman 2:40 de carrera. A 5:30 min/km, los mismos 200 m toman 66 s. La consulta se guarda por separado del entrenamiento anterior y la animación sigue siendo una simulación acelerada.

### Optimizar cada vuelta

**Optimizar** empieza a contar cuando ya estás en tu salida y empiezas a correr. Solo puede añadir caminatas entre vueltas. Una sola vuelta no incluye caminata y el recorrido termina en la última llegada.

Entre vueltas, la calculadora elige la salida más cercana a tu llegada. Compara tu salida inicial con la posición que resulta de girarla 180° alrededor del centro de la pista. Si arrastras al corredor, ambas posiciones cambian juntas. En caso de empate, se prefiere tu salida inicial. Puedes avanzar o retroceder a pie. Siempre corres en sentido antihorario.

En **Referencias y opciones del mapa** puedes ajustar **Máximo a pie entre vueltas**. El valor inicial es de 65 m. Cuando el ajuste supera ese máximo, sigues desde tu llegada y la siguiente vuelta se calcula desde ahí.

Ejemplos con la salida original y el carril medio de 357 m.

| Carrera | Caminata entre vueltas | Distancia total |
| --- | --- | --- |
| 1 × 100 m | Ninguna | 100 m |
| 2 × 150 m | Avanza 28.5 m hasta la marca de 178.5 m | 328.5 m |
| 2 × 200 m | Retrocede 21.5 m hasta la marca de 178.5 m | 421.5 m |
| 2 × 300 m | Avanza 57 m hasta tu salida | 657 m |
| 4 × 100 m | Retrocede 21.5 m solo antes de la tercera vuelta | 421.5 m |

En el carril interior de 350 m, **3 × 1,000 m** con optimización incluye dos caminatas de 50 m. Corres 3,000 m y caminas 100 m entre repeticiones. El trayecto total suma 3,100 m.

Si sales de la esquina superior izquierda del mismo carril y corres 200 m, retrocedes 25 m para empezar la segunda vuelta en la esquina inferior derecha. Si mueves la salida a una curva, la segunda empieza en la curva contraria. Las distancias se cuentan desde el corredor. Si calibraste el carril con varias mediciones, la calculadora usa esas medidas para convertir la posición en metros.

El mapa solo señala las salidas y llegadas que usas. La línea amarilla punteada indica la caminata hacia la salida de la vuelta seleccionada. **Animar todo** sigue las vueltas en orden. Las caminatas se suman al trayecto total y se excluyen del tiempo y los metros de carrera. **Deshacer** recupera el recorrido continuo.

## Mapa interactivo

El plano toma como referencia la [vista satelital del Deportivo Benito Juárez](https://www.google.com/maps/@19.3716825,-99.1597265,186m/data=!3m1!1e3). Las rectas se inclinan 10.1° hacia el este respecto al norte. El plano usa la misma escala para los carriles, los bordes y la cancha. El carril medio es el valor inicial.

El rectángulo de juego mide aproximadamente 90.4 × 59.7 m dentro de la superficie azul de 94 × 63 m. La cancha queda unos 1.1 m al sur del centro de la pista. Las cuatro cubiertas del lado derecho, la cubierta curva al sur, las bancas y las porterías ayudan a ubicar la salida y la meta. Se omiten los árboles para mantener los bordes visibles.

La salida predeterminada está en la esquina superior izquierda, donde se unen la recta y la curva. Usa **Salida**, junto a **Carril**, para elegir cualquiera de las cuatro esquinas. La elección se conserva al cambiar de carril. **Inicio habitual** recupera la esquina superior izquierda.

Arrastra la etiqueta del corredor o su punto sobre la pista para mover la salida. También admite flechas de teclado, Shift para pasos de 10 m, Home para el punto 0 calibrado y End para el final de esa vuelta.

Cuando hay varias vueltas, las flechas y el selector sobre el mapa permiten consultar la salida, la llegada y la caminata de cada una. **Todas las vueltas** muestra el conjunto. Selecciona un círculo para ver su detalle. Si varias vueltas coinciden, el selector permite abrir cualquiera de ellas. Tanto las posiciones como las marcas opcionales cada 50 m se cuentan desde la salida inicial en sentido antihorario.

**Referencias y opciones del mapa** reúne las marcas cada 50 m, el regreso al inicio habitual y la calibración física. La ampliación conserva el tamaño de los círculos y recuadra la pista.

### Explorar kilómetros

**Por kilómetro** muestra un recorrido continuo desde la salida elegida. El deslizador permite inspeccionar cualquier metro. Las etiquetas indican dónde termina cada kilómetro; seleccionarlas coloca el avance allí.

La reproducción es una simulación acelerada de 1 km cada 5 segundos, con pausa y repetición. No usa GPS ni representa la posición real del corredor.

Ejemplo en carril medio, desde la referencia 0 y en sentido antihorario: los kilómetros 1 a 5 terminan en 286, 215, 144, 73 y 2 m, respectivamente.

## Criterio de la revisión visual

La revisión aplicó la skill abierta [frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md): prioridad al mapa, significado en las formas y colores, y controles secundarios fuera del recorrido principal. Se conservaron el sistema visual, las mediciones, la orientación, los datos guardados y las funciones de cálculo. La consulta de referencias en Mobbin no estuvo disponible porque requiere un plan de pago; no se usaron referencias de su catálogo.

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

Todos los recursos usan rutas relativas; funcionan en un sitio de proyecto.

Publica estos archivos en la rama main del repositorio. En **Settings → Pages**, elige **Deploy from a branch**, rama **main**, carpeta **/(root)**. El archivo .nojekyll evita procesar el sitio como Jekyll.

Repositorio: https://github.com/mr-gilberto/runningpistabenitojuarez

Destino previsto: https://mr-gilberto.github.io/runningpistabenitojuarez/

## Verificación

Con Node.js 18 o posterior:

    npm test

Las pruebas cubren las tres longitudes, continuidad entre series, recuperación, sentido inverso, ritmo y tiempo, validación e identificación del campo incorrecto, vueltas completas, calibración circular, coincidencias de puntos, kilómetros, distribución de etiquetas en móvil y escritorio, y recuperación y validación de preferencias.

La revisión de interfaz en Chrome usó contextos aislados para conservar los datos del usuario. Cubrió arrastre con ratón y entrada táctil emulada, los tres carriles, teclado, campos vacíos, límites hasta 10 km por vuelta, recarga, enlaces compartidos, consulta de ritmo y exploración de kilómetros. No requiere backend para probar estas rutas.

La matriz de cálculo contrasta 3,240 sesiones con una fórmula acumulada independiente: tres carriles, ambos sentidos, tres recuperaciones, salidas desplazadas, doce distancias y cinco objetivos por ritmo o segundos. El tiempo total suma solo el esfuerzo de las series; no incluye descansos ni el regreso a la salida. Las pruebas de persistencia comprueban que un fallo de almacenamiento conserva el enlace compartido y que los ajustes inactivos no se pierden al guardar.

Las pruebas de vueltas comprueban N × distancia, las posiciones de cada inicio y llegada en los tres carriles y la conservación de N al cambiar metros. Las pruebas de optimización verifican ambas referencias, los empates y las salidas desplazadas. Un cálculo independiente en decímetros revisa 535,500 vueltas al combinar todas las posiciones posibles de cada carril con 50 repeticiones. Las pruebas de animación comprueban las transiciones entre caminata y carrera, las pausas y la parada exacta en la meta.
