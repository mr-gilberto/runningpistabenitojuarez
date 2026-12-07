# Pista BJ

Calculadora visual de vueltas y distancias para la pista Benito Juárez, CDMX. Aplicación estática en HTML, CSS y JavaScript, sin dependencias de ejecución, cuentas ni backend.

## Ejecutar localmente

Desde esta carpeta:

    npm start

Abre http://127.0.0.1:4187. También puedes ejecutar directamente:

    python3 -m http.server 4187 --bind 127.0.0.1

Usa un servidor HTTP: los módulos JavaScript no se cargan correctamente al abrir el archivo mediante file://.

## Calculadora de vueltas

La vista inicial es **Calculadora**. Elige el carril y una distancia total: 100, 200, 300, 400, 600, 800 o 1,000 m. **Otra** permite escribir una distancia entre 1 y 10,000 m. La aplicación muestra las vueltas completas, el tramo restante y una sola llegada en el mapa.

- Carril interior: 350 m. Medio: 357 m. Exterior: 364 m. Longitudes proporcionadas por el usuario, medidas físicamente.
- **+** suma una vuelta completa del carril elegido; **−** la quita. El tramo restante se conserva. Por ejemplo, 1,000 m en el carril medio son 2 vueltas + 286 m. Al sumar una vuelta, pasan a ser 1,357 m: 3 vueltas + 286 m.
- Una vuelta extra termina en el mismo punto del mapa. Cambian los metros totales y la vuelta de llegada.
- Puedes escribir la cantidad de vueltas completas. Para distancias menores a una vuelta, el contador muestra 0 y los metros restantes. Los límites impiden una distancia total de cero o superior a 10 km.
- Cambiar de carril conserva la distancia total y vuelve a calcular sus vueltas y metros restantes. Cambiar el sentido actualiza la llegada.
- La distancia, el carril, la salida y las referencias se guardan en el navegador. Los enlaces compartidos incluyen esos datos.
- La tabla y los controles de series ya no forman parte de la calculadora. Se conservan los datos de sesiones anteriores en el formato guardado para mantener la compatibilidad de sus referencias y enlaces.

## Mapa interactivo

La pista tiene dos rectas paralelas y dos curvas redondeadas, con la orientación de la referencia visual. Las canchas interiores ayudan a reconocer el lado de la llegada. El carril medio es el valor inicial.

Arrastra al corredor para mover la salida. También admite flechas de teclado, Shift para pasos de 10 m, Home para el punto 0 calibrado y End para el final de esa vuelta. **Inicio habitual**, dentro de las opciones del mapa, recupera la curva superior derecha.

La marca de llegada muestra el recorrido total. Su círculo indica la vuelta durante la que terminas: 800 m en el carril medio acaban en la vuelta 3, después de 2 vueltas completas y 86 m. Las marcas opcionales cada 50 m se cuentan desde la salida, en el sentido elegido.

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

Las pruebas de vueltas comprueban que cada incremento suma exactamente la longitud del carril, conserva los metros restantes y la posición final, y respeta los límites de distancia.
