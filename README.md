# PARADA 50

Un juego indie de terror psicológico en primera persona. Conduce el último tren de evacuación hasta la estación 50 mientras identificas pasajeros con comportamientos o rasgos anómalos.

## Prototipo inicial

El archivo `index.html` contiene el prototipo original de Jabreu: cabina 3D, conducción, estaciones, puertas, CCTV, visión térmica, pasajeros, especialistas y desacople de vagones.

Abre el HTML en un navegador compatible con WebGL. Requiere internet para cargar Three.js r128 desde un CDN. Se recomienda teclado y ratón.

| Control | Acción |
| --- | --- |
| W / S | Acelerar / frenar |
| E | Puertas |
| T | Visión térmica |
| C | Cambiar cámara |
| X | Desacoplar vagón |
| Ratón | Mirar alrededor |

## Dirección de diseño

- El personaje permanece en la cabina; no hay exploración a pie.
- Sin jumpscares ni sustos repentinos. La tensión nace de la observación, el sonido ambiental y la incertidumbre.
- Las criaturas se descubren por movimientos y deformidades inquietantes, no por una apariencia monstruosa explícita desde el inicio.
- Las anomalías físicas de un pasajero no son necesariamente prueba de una amenaza: hay inocentes heridos, nerviosos o cansados.
- Llegar a la parada 50 es el objetivo central. No ampliar el alcance a un simulador ferroviario de mundo abierto.

## Hoja de ruta

1. Revisión del prototipo y laboratorio de pruebas sin tensión.
2. Cabina y estaciones con iluminación narrativa y audio ambiental.
3. Modelos de pasajeros articulados y biblioteca de animaciones normales/anómalas.
4. CCTV, señales observables, decisiones y consecuencias equilibradas.
5. Progresión aleatoria de 50 estaciones y prueba de partidas completas.
6. Optimización, accesibilidad y pulido.

El prototipo original se conserva sin modificaciones; las reglas y mejoras anteriores son objetivos para futuras versiones.
