# PARADA 50

Un juego indie de terror psicológico en primera persona. Conduce el último tren de evacuación hasta la estación 50 mientras identificas pasajeros con comportamientos o rasgos anómalos.

## Prototipo actual — interior v0.2

El archivo `index.html` mantiene la conducción, estaciones, puertas, CCTV, visión térmica, pasajeros, especialistas y desacople de vagones del prototipo original de Jabreu. `train-interior.js` construye una cabina y un vagón ferroviario detallados con geometría procedural original.

Abre el HTML junto a `train-interior.js` en un navegador compatible con WebGL o sirve la carpeta con `python -m http.server 8000`. Requiere internet para cargar Three.js r128 desde un CDN. Se recomienda teclado y ratón; el laboratorio admite arrastre táctil y botones de cámara.

| Control | Acción |
| --- | --- |
| W / S | Acelerar / frenar |
| E | Puertas |
| T | Visión térmica |
| C | Cambiar vagón / cámara exterior |
| V | Ampliar CCTV / volver a cabina |
| B | Alternar ángulo A/B en cada vagón |
| Esc | Volver a la cabina |
| X | Desacoplar vagón |
| Ratón | Mirar alrededor |

## Laboratorio de interiores

En el menú inicial selecciona **INSPECCIONAR TREN · SIN AMENAZAS**, o abre `index.html?lab=interior`. El laboratorio no activa el avance, el consumo de recursos, el abordaje, las amenazas ni el desacople. Los cuatro vagones de prueba contienen 0, 2, 4 y 6 pasajeros.

- Cabina con perspectiva fija al asiento, parabrisas, consola, LCD funcional, velocímetro, interruptores, radio, asiento y monitor.
- Interior del vagón compartido por los canales: seis asientos independientes, pasillo, vestíbulos, ventanas, puertas deslizantes, compuertas, pasamanos, agarraderas y luces.
- Dos perspectivas CCTV distintas, señal de mayor resolución y vista ampliada.
- Puertas derechas animadas sincronizadas con el estado del conductor; las izquierdas permanecen cerradas.
- Iluminación interior estable, sin parpadeos de alarma ni cambio forzoso de cámara al infiltrarse una amenaza. Las mecánicas de amenaza originales aún existen en el modo normal.
- Los objetos repetidos estáticos se agrupan con instancias de Three.js; puertas y controles conservan sus animaciones e interacciones.

**Alcance:** el escenario de vagón mostrado en CCTV se reutiliza por canal con sus ocupantes correspondientes; aún no existen cuatro vagones contiguos físicamente modelados ni modelos humanos articulados. Los pasajeros siguen siendo sprites del prototipo.

### Verificación técnica

Pruebas de sintaxis y de geometría/estado con Three.js r128 exacto, sin WebGL:

```sh
npm install --no-save three@0.128.0
node tests/interior-smoke.cjs
```

También acepta una ruta a Three.js r128 ya descargado: `node tests/interior-smoke.cjs /ruta/three.min.js`.

Las pruebas comprueban el laboratorio, las puertas, las cámaras, los pasajeros por canal, el aislamiento de render, la adaptación de resolución y la conducción básica. La inspección visual en un navegador WebGL real y el rendimiento en móviles quedan pendientes.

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

La primera versión original permanece en el historial de Git. El rediseño interior no pretende dar por resueltas las mecánicas de amenaza, anomalías ni la progresión de las 50 estaciones.
