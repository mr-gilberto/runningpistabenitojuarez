# Pista BJ

Calculadora visual de series para la pista Benito Juárez, CDMX. Aplicación estática en HTML, CSS y JavaScript, sin dependencias de ejecución, cuentas ni backend.

## Ejecutar localmente

Desde esta carpeta:

    npm start

Abre http://127.0.0.1:4187. También puedes ejecutar directamente:

    python3 -m http.server 4187 --bind 127.0.0.1

Usa un servidor HTTP: los módulos JavaScript no se cargan correctamente al abrir el archivo mediante file://.

## Entrenamientos

- Carril interior: 350 m. Medio: 357 m. Exterior: 364 m. Longitudes proporcionadas por el usuario, medidas físicamente.
- Bloques editables de repeticiones y distancia. Incluye plantillas de 100, 200, 400, 800 y 1,000 m y una escalera.
- Objetivo por ritmo en min:seg/km o por segundos para cada repetición.
- Recuperación en la llegada, trote de distancia conocida o regreso a la salida inicial.
- Ambos sentidos de carrera. Las referencias de posición siempre crecen en sentido antihorario.
- Selección manual de la serie, persistencia local y enlaces que precargan el entrenamiento y la calibración.

El tiempo mostrado es un objetivo calculado. La aplicación no detecta la posición real del corredor ni mide su velocidad.

## Precisión de las referencias

El cálculo usa la longitud de cada carril. Por ejemplo, 400 m equivalen a una vuelta más 50, 43 o 36 m, respectivamente.

La pista vectorial conserva aproximadamente la forma y orientación de la referencia visual, pero no es un levantamiento topográfico. La longitud total no permite localizar con precisión un punto sobre una imagen o esquema.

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

Las pruebas cubren las tres longitudes, continuidad entre series, recuperación, sentido inverso, ritmo y tiempo, validación, vueltas completas y calibración circular.
