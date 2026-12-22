# PARADA 50

Juego indie de terror psicológico en primera persona. El conductor no abandona su asiento: debe alcanzar la estación 50 y rescatar personas sin permitir que las amenazas entren al tren.

## Prototipo actual — La llegada v0.4

1. Pulsa **Siguiente parada**. El tren viaja automáticamente y frena exactamente en el andén.
2. Las puertas se abren automáticamente al llegar. Entre tres y cinco personas se acercan de frente por el vestíbulo, con una figura que parte desde la oscuridad del fondo.
3. Los pasajeros abordan por sí mismos mientras haya plazas y espacio entre las hojas. Decide cuándo pulsar **Cerrar puerta**: el cierre toma aproximadamente un segundo. Si alguien cruza antes de que el hueco sea demasiado estrecho, llega a bordo. Si cierras temprano, dejas personas fuera; si cierras tarde, la figura también puede entrar.
4. Durante el cierre no se puede iniciar el viaje ni desacoplar vagones. No se pueden reabrir las puertas en esa parada. Una vez cerradas, pulsa **Siguiente parada**; el tren nunca parte solo.
5. Vigila a los ocupantes con el monitor de vagones. No hay avisos que identifiquen directamente a un infiltrado; son sus rasgos y las consecuencias posteriores los que ofrecen pistas.
6. Tras la parada 50, **Finalizar ruta** calcula el resultado y revela los posibles infiltrados.

La cabina conserva dos monitores 3D independientes con botones para ampliarlos: puerta y vagones. La estación presenta un corredor frontal amplio con mosaicos sucios, paredes con humedad, tuberías oxidadas, bancos gastados, charcos, restos y una entrada oscura al fondo. Las luces lejanas pierden intensidad irregular y gradualmente; la zona de entrada mantiene luz estable. El botón **Luz estable** elimina las variaciones ambientales; se respeta la preferencia del navegador de reducir movimiento. No hay jumpscares, cortes automáticos de cámara ni flashes violentos.

Los pasajeros son humanoides originales 3D procedurales articulados. Algunas personas inocentes también caminan de manera inusual. La térmica aporta una pista ambigua, no una respuesta binaria. La figura acorta la distancia respecto al grupo a medida que avanza la ruta.

Se conservan cuatro vagones con seis plazas cada uno. Cuando las plazas se agotan, las personas esperan fuera, pero una amenaza aún puede entrar de pie. Las consecuencias de una infiltración se manifiestan gradualmente en el recuento y el resultado final, sin ataques visibles. El balance de capacidad y el ritmo de la ruta completa son provisionales.

## Prueba

[Versión de GitHub Pages](https://jabreusic.github.io/50-paradas/) (si GitHub Pages está configurado para publicar esta rama).

También puedes servir la carpeta completa con `python -m http.server 8000` y abrir `index.html`. Se carga Three.js r128 desde CDN, junto a `train-interior.js` y `station-inspection.js`. Se recomienda jugar en horizontal en el móvil; todos los controles principales tienen botones táctiles.

| Control | Acción |
| --- | --- |
| N | Siguiente parada / finalizar |
| E / Espacio | Cerrar puerta (en la estación) |
| D | Ampliar monitor de puerta / volver a cabina |
| V | Ampliar monitor de vagones / volver a cabina |
| C | Cambiar vagón / cámara exterior |
| B | Alternar perspectiva A/B del vagón |
| T | Visión térmica |
| X | Desacoplar último vagón (solo fuera del abordaje) |
| Luz estable | Alternar iluminación ambiental irregular |
| Esc | Volver a cabina |
| Ratón / arrastre táctil | Mirar alrededor |

## Laboratorio sin amenazas

Selecciona **INSPECCIONAR TREN · SIN AMENAZAS** en el menú, o abre `index.html?lab=interior`. Mantiene el tren quieto, presenta cuatro canales con 0, 2, 4 y 6 pasajeros, y una persona de muestra en la estación. Permite abrir y cerrar las puertas, observar ambos monitores y probar las cámaras sin abordar ni iniciar amenazas.

## Arquitectura y alcance

- `train-interior.js`: cabina funcional, instrumentos, dos monitores físicos y vagón procedural.
- `station-inspection.js`: máquina de estados de viaje, apertura, abordaje y cierre, generación y animación de pasajeros, cámara frontal y estación.
- `index.html`: entrada, estado del tren, UI táctil, audio, simulación, composición y renderizado.
- El vagón CCTV se reutiliza por canal con sus ocupantes correspondientes. La cámara de puerta se renderiza en su propio conjunto virtual. Aún no es un tren con cuatro vagones físicamente contiguos en un único escenario.
- Los modelos son geométricos estilizados, no personajes fotorrealistas. Pendientes: modelos y animaciones más naturales, audio detallado, balance de plazas y dificultad.

## Verificación técnica

```sh
npm install --no-save three@0.128.0
node tests/route-smoke.cjs
node tests/interior-smoke.cjs
```

El segundo script también acepta una ruta local a Three.js r128. Las pruebas verifican la ruta de 50 estaciones, el interbloqueo de puertas y marcha, el abordaje simultáneo, cierre manual temprano y tardío, ingreso de la figura, orientación de la aproximación y luces estables, fidelidad del estado de los monitores y el laboratorio usando geometría Three.js real con renderer simulado. Se requiere comprobar el aspecto y los FPS en un navegador WebGL real.
