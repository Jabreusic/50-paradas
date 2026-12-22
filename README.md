# PARADA 50

Juego indie de terror psicológico en primera persona. El conductor no abandona su asiento: debe llegar a la estación 50 seleccionando a los pasajeros.

## Prototipo actual — Ruta e inspección v0.3

1. Pulsa **Siguiente parada**. El tren viaja automáticamente y frena exactamente en el andén.
2. El monitor de puerta muestra un vestíbulo y una estación amplia. Los pasajeros se acercan de frente por un único corredor y esperan en la línea de inspección.
3. **Admitir** abre las hojas para esa persona, la deja abordar y cierra las puertas. **Rechazar** mantiene las puertas cerradas y el pasajero se retira.
4. El monitor de vagones permite vigilar a quienes ya entraron. Cada persona conserva su apariencia y rasgos habituales o anómalos.
5. Cuando quieras, pulsa **Siguiente parada**. Los pendientes quedan atrás; no se puede partir durante el abordaje o cierre.
6. Tras la parada 50, **Finalizar ruta** calcula el resultado y revela los posibles infiltrados.

La cabina tiene dos monitores 3D independientes con botones para ampliarlos: puerta y vagones. La estación de inspección tiene un corredor de aproximación frontal, luces estables y espacio lateral. Los pasajeros son humanoides originales 3D procedurales articulados. Alteraciones como brazos largos, marcha rígida, cabeza inclinada y rodillas anómalas no sustituyen el modelo por un monstruo explícito. Algunos inocentes también tienen comportamientos inusuales. La térmica aporta una pista ambigua, no una respuesta binaria.

El tren conserva cuatro vagones con seis plazas cada uno. Cuando está lleno se puede rechazar, abandonar el pendiente o gestionar el desacople del último vagón. Las consecuencias de una infiltración se manifiestan gradualmente en el recuento y el resultado final, no con ataques visibles, parpadeos, apariciones sorpresa o cortes automáticos de cámara.

## Prueba

[Versión de GitHub Pages](https://jabreusic.github.io/50-paradas/) (si GitHub Pages está configurado para publicar esta rama).

También puedes servir la carpeta completa con `python -m http.server 8000` y abrir `index.html`. Se carga Three.js r128 desde CDN, junto a `train-interior.js` y `station-inspection.js`. Se recomienda jugar en horizontal en el móvil; todos los controles principales tienen botones táctiles.

| Control | Acción |
| --- | --- |
| N | Siguiente parada / finalizar |
| E | Admitir al pasajero actual (solo en inspección) |
| R | Rechazar |
| D | Ampliar monitor de puerta / volver a cabina |
| V | Ampliar monitor de vagones / volver a cabina |
| C | Cambiar vagón / cámara exterior |
| B | Alternar perspectiva A/B del vagón |
| T | Visión térmica |
| X | Desacoplar último vagón |
| Esc | Volver a cabina |
| Ratón / arrastre táctil | Mirar alrededor |

## Laboratorio sin amenazas

Selecciona **INSPECCIONAR TREN · SIN AMENAZAS** en el menú, o abre `index.html?lab=interior`. Mantiene el tren quieto, presenta cuatro canales con 0, 2, 4 y 6 pasajeros, y una persona de muestra en la estación. Permite abrir y cerrar las puertas, observar ambos monitores y probar las cámaras sin abordar ni iniciar amenazas.

## Arquitectura y alcance

- `train-interior.js`: cabina funcional, instrumentos, dos monitores físicos y vagón procedural.
- `station-inspection.js`: máquina de estados de viaje/inspección, generación y animación de pasajeros, cámara frontal y estación.
- `index.html`: entrada, estado del tren, UI táctil, audio, simulación, composición y renderizado.
- El vagón CCTV se reutiliza por canal con sus ocupantes correspondientes. La cámara de puerta se renderiza en su propio conjunto virtual. Aún no es un tren con cuatro vagones físicamente contiguos en un único escenario.
- Los modelos son geométricos estilizados, no personajes fotorrealistas. Pendientes: modelos y animaciones más naturales, arte ambiental, audio detallado, balance de plazas y dificultad.

## Verificación técnica

```sh
npm install --no-save three@0.128.0
node tests/route-smoke.cjs
node tests/interior-smoke.cjs
```

El segundo script también acepta una ruta local a Three.js r128. Las pruebas verifican la ruta de 50 estaciones, el interbloqueo de puertas y marcha, el abordaje individual, rechazo, salida anticipada, orientación de la aproximación, fidelidad del estado de los monitores y el laboratorio usando geometría Three.js real con renderer simulado. Se requiere comprobar el aspecto y los FPS en un navegador WebGL real.
