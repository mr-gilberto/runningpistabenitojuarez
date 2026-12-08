# Pista BJ

Calculadora visual de vueltas y distancias para la pista Benito Juárez, CDMX. Aplicación estática en HTML, CSS y JavaScript, sin dependencias de ejecución, cuentas ni backend.

## Ejecutar localmente

Desde esta carpeta:

    npm start

Abre http://127.0.0.1:4187. También puedes ejecutar directamente:

    python3 -m http.server 4187 --bind 127.0.0.1

Usa un servidor HTTP: los módulos JavaScript no se cargan correctamente al abrir el archivo mediante file://.

## Calculadora de vueltas

La operación es **N vueltas × metros por vuelta = distancia total**. Aquí «vueltas» indica cuántas veces repites el tramo elegido; no se suman metros extra.

Ejemplo: **4 × 200 m = 800 m**. Cada vuelta empieza donde acaba la anterior. En el carril medio, sus llegadas quedan a 200, 43, 243 y 86 m desde la salida dentro de una vuelta de pista.

- **− / cantidad / +** cambia el número de vueltas, entre 1 y 50. La cantidad se conserva al cambiar metros o carril, al recargar y al compartir.
- Elige 100, 200, 300, 400, 600, 800 o 1,000 m por vuelta. **Otra** admite entre 1 y 10,000 m por vuelta.
- Carril interior: 350 m. Medio: 357 m. Exterior: 364 m. Longitudes proporcionadas por el usuario, medidas físicamente. El carril determina las posiciones de inicio y llegada de cada tramo.
- El mapa muestra cada inicio con un círculo hueco y cada llegada con un círculo relleno. El número y el color identifican la misma vuelta. Las coincidencias del mismo tipo se agrupan y el detalle conserva todos sus números.
- **Animar recorrido** mueve al corredor por las N vueltas, con pausa, continuación y repetición. Muestra metros recorridos y vuelta actual, y se detiene en la llegada final. Cambiar metros, cantidad, carril, salida o sentido reinicia la simulación.
- La tabla de series permanece eliminada. Se conservan los datos de sesiones anteriores para mantener la compatibilidad de sus referencias y enlaces.

## Mapa interactivo

La cancha azul central sigue el contorno exterior de la superficie en la foto. Sus líneas de juego quedan dentro de ese borde. El mapa gira el conjunto 5° para dejar las rectas de la pista a 3.7° de la vertical. El carril medio es el valor inicial.

Arrastra al corredor para mover la salida. También admite flechas de teclado, Shift para pasos de 10 m, Home para el punto 0 calibrado y End para el final de esa vuelta. **Inicio habitual**, dentro de las opciones del mapa, recupera la curva superior derecha.

Cada vuelta del cálculo tiene inicio y llegada numerados. Selecciona un círculo para ver su detalle; si varias vueltas coinciden, el selector permite abrir cualquiera de ellas. Las marcas opcionales cada 50 m se cuentan desde la salida inicial, en el sentido elegido.

**Referencias y opciones del mapa** reúne las marcas cada 50 m, el regreso al inicio habitual y la calibración física. La ampliación conserva el tamaño de los círculos y recuadra la pista.

### Explorar kilómetros

**Por kilómetro** muestra un recorrido continuo desde la salida elegida. El deslizador permite inspeccionar cualquier metro. Las etiquetas indican dónde termina cada kilómetro; seleccionarlas coloca el avance allí.

La reproducción es una simulación acelerada de 1 km cada 5 segundos, con pausa y repetición. No usa GPS ni representa la posición real del corredor.

Ejemplo en carril medio, desde la referencia 0 y en sentido antihorario: los kilómetros 1 a 5 terminan en 286, 215, 144, 73 y 2 m, respectivamente.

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

La revisión de interfaz se realizó en un origen local separado para conservar los datos del usuario. Cubrió suma y resta de vueltas, los tres carriles, entrada por teclado, campos vacíos, límites hasta 10 km, cambio de sentido, persistencia al recargar, exploración de kilómetros y ausencia de la tabla. No requiere backend para probar estas rutas.

La matriz de cálculo contrasta 3,240 sesiones con una fórmula acumulada independiente: tres carriles, ambos sentidos, tres recuperaciones, salidas desplazadas, doce distancias y cinco objetivos por ritmo o segundos. El tiempo total suma solo el esfuerzo de las series; no incluye descansos ni el regreso a la salida. Las pruebas de persistencia comprueban que un fallo de almacenamiento conserva el enlace compartido y que los ajustes inactivos no se pierden al guardar.

Las pruebas de vueltas comprueban N × distancia, las posiciones de cada inicio y llegada en los tres carriles y ambos sentidos, y la conservación de N al cambiar metros. Las pruebas de animación comprueban avance, pausa temporal sin salto y parada exacta en la meta.
