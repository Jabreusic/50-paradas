# PARADA 50

Un juego indie de terror psicológico en primera persona. Conduce el último tren de evacuación hasta la estación 50 mientras identificas pasajeros con comportamientos o rasgos anómalos.

## Prototipo inicial

El archivo `index.html` contiene el prototipo original de Jabreu: cabina 3D, conducción, estaciones, puertas, CCTV, visión térmica, pasajeros, especialistas y desacople de vagones.

Abre el HTML en un navegador compatible con WebGL. Requiere internet para cargar Three.js r128 desde un CDN. Se recomienda teclado y ratón.

| Control | Acción |
| --- | --- |
| W / S | Acelerar / frenar |
| E | Puertas |
| T | Visión UV/térmica (batería escasa, en ráfagas) |
| F | Descarga UV: empuja al monstruo del vagón del CCTV hacia atrás; en el último vagón, en parada con puertas abiertas, lo expulsa al andén |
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

## Versión de tensión v0.9

- Director de eventos por parada (desde la parada 3): vacía de verdad (16%), parece vacía y viene un civil corriendo (16%), parece vacía y viene un monstruo corriendo (14%), solo civiles y un monstruo rápido detrás de ellos (20%) o parada normal con posibles imitadores (34%).
- Más velocidad y sensación de velocidad (FOV dinámico, vibración, traqueteo), iluminación más oscura y batería UV/térmica reducida.
- El monstruo que no entra golpea la puerta cerrada: la sacude, baja su integridad y puede romperla. Los obreros la reparan entre paradas.
- Sacar monstruos sin desacoplar: la descarga UV (F) los empuja vagón a vagón hacia atrás y, en el último vagón con puertas abiertas en una parada, los expulsa al andén. Hay que cerrar rápido o vuelven a entrar. En marcha la UV solo aturde; la salida sigue siendo desacoplar (X).
