# PARADA 50

Juego indie de terror psicológico en primera persona. El conductor no abandona su asiento: debe alcanzar la estación 50 y rescatar personas sin permitir que las amenazas entren al tren.

## Prototipo actual — Pasajeros reales y amenazas v0.6.1

1. Pulsa **Siguiente parada**. El tren viaja automáticamente y frena exactamente en el andén.
2. Las puertas se abren automáticamente al llegar. Entre tres y cinco personas se acercan de frente por el vestíbulo, con una figura que parte desde la oscuridad del fondo.
3. Los pasajeros abordan por sí mismos mientras haya plazas y espacio entre las hojas. Decide cuándo pulsar **Cerrar puerta**: el cierre toma aproximadamente un segundo. Si alguien cruza antes de que el hueco sea demasiado estrecho, llega a bordo. Si cierras temprano, dejas personas fuera; si cierras tarde, la figura también puede entrar.
4. Durante el cierre no se puede iniciar el viaje ni desacoplar vagones. No se pueden reabrir las puertas en esa parada. Una vez cerradas, pulsa **Siguiente parada**; el tren nunca parte solo.
5. Vigila a los ocupantes con el monitor de vagones. No hay avisos que identifiquen directamente a un infiltrado; son sus rasgos y las consecuencias posteriores los que ofrecen pistas.
6. Tras la parada 50, **Finalizar ruta** calcula el resultado y revela los posibles infiltrados.

La cabina conserva dos monitores 3D independientes con botones para ampliarlos: puerta y vagones. La estación presenta un corredor frontal amplio con mosaicos sucios, paredes con humedad, tuberías oxidadas, bancos gastados, charcos, restos y una entrada oscura al fondo. Las luces lejanas pierden intensidad irregular y gradualmente; la zona de entrada mantiene luz estable. El botón **Luz estable** elimina las variaciones ambientales; se respeta la preferencia del navegador de reducir movimiento. No hay jumpscares, cortes automáticos de cámara ni flashes violentos.

Los pasajeros utilizan los seis modelos GLB del laboratorio independiente: mallas anatómicas MakeHuman y vestuario CC0, texturas, expresiones faciales y 52 huesos por identidad. Se conserva la misma identidad al abordar y al pasar al CCTV interior. Las animaciones del juego ajustan la velocidad de marcha al desplazamiento, mantienen posturas de espera y sentado y deforman cuello, tronco, brazos, marcha y expresión de manera progresiva. Algunas personas inocentes presentan leves irregularidades y la térmica sigue siendo una pista ambigua.

En determinadas estaciones puede llegar un grupo íntegramente de impostores; también pueden llegar grupos mixtos o civiles normales. En los grupos mixtos, toda persona real se aproxima y alcanza la entrada antes que los impostores: incluso al final de la ruta, ningún monstruo adelanta a un humano que todavía se acerca. Los civiles que quedan fuera esperan a un lado de la entrada. Las variantes progresivas ocultan las anomalías a más de 7,3 metros y alcanzan su intensidad máxima cerca de la puerta; otras se mantienen sutiles o resultan visibles desde el inicio. Después de un cierre, hasta dos personas bloqueadas pueden acercarse a las hojas y golpearlas: hasta tres golpes por impostor o un golpe de protesta de un civil. No fuerzan la apertura, no bloquean la partida y no provocan cortes de cámara ni sustos repentinos.

Se conservan cuatro vagones con seis plazas cada uno. Cuando las plazas se agotan, las personas esperan fuera, pero una amenaza aún puede entrar de pie. Las consecuencias de una infiltración se manifiestan gradualmente en el recuento y el resultado final, sin ataques visibles. El balance de capacidad y el ritmo de la ruta completa son provisionales.

## Prueba

[Versión de GitHub Pages](https://jabreusic.github.io/50-paradas/) (si GitHub Pages está configurado para publicar esta rama).

También puedes servir la carpeta completa con `python -m http.server 8000` y abrir `index.html`. Three.js r128, GLTFLoader y SkeletonUtils se cargan localmente desde `laboratorio-humanos/vendor/`. Se precargan los seis GLB (aprox. 27 MB) antes de arrancar. Si falla la descarga, el menú avisa y conserva los personajes procedurales de respaldo; estos no tienen toda la deformación progresiva de los GLB. Se recomienda jugar en horizontal en el móvil; todos los controles principales tienen botones táctiles.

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

### Laboratorio de humanos y humanoides

Abre [el laboratorio de modelos](https://jabreusic.github.io/50-paradas/?lab=humanos&v=06). Permite comparar seis muestras con luz estable: tres humanos, una marcha asimétrica y dos anomalías ya existentes. Alterna **Otro modelo** y **Probar marcha** (animación en el sitio). No hay amenazas, abordajes, persecuciones ni progreso de la ruta.

### Laboratorio independiente de Astra

El [laboratorio original](https://jabreusic.github.io/50-paradas/laboratorio-humanos/) permanece intacto y continúa sirviendo para comparar humanos y humanoides, movimiento, anatomía y expresiones de forma aislada. Los modelos y sus licencias están en `laboratorio-humanos/modelos/` y `laboratorio-humanos/licencias/`.

## Arquitectura y alcance

- `train-interior.js`: cabina funcional, instrumentos, dos monitores físicos y vagón procedural.
- `station-inspection.js`: máquina de estados de viaje, apertura, abordaje y cierre, generación y animación de pasajeros, cámara frontal y estación.
- `passenger-motion.js`: adaptación de la marcha, postura, expresiones y cinemática del laboratorio original para la partida.
- `human-passengers.js`: carga de GLB, clones con esqueletos independientes, geometría/texturas compartidas, modo térmico y reutilización de recursos.
- `index.html`: entrada, estado del tren, UI táctil, audio, simulación, composición y renderizado. Reutiliza actores del vagón visible, limita resolución móvil a 1024 px en el lado mayor y reduce actualizaciones de poses lejanas o fuera del monitor ampliado.
- El vagón CCTV se reutiliza por canal con sus ocupantes correspondientes. La cámara de puerta se renderiza en su propio conjunto virtual. Aún no es un tren con cuatro vagones físicamente contiguos en un único escenario.
- Los modelos son texturizados y articulados, no son escaneos fotorrealistas. El ajuste de postura sobre el banco y el contacto exacto de las manos con la puerta son aproximaciones visuales. Pendientes: validación del render y FPS en dispositivos reales, audio detallado, balance de plazas y dificultad.

## Verificación técnica

```sh
node tests/route-smoke.cjs
node tests/interior-smoke.cjs "$(pwd)/laboratorio-humanos/vendor/three.min.js"
node tests/humanoid-smoke.cjs "$(pwd)/laboratorio-humanos/vendor/three.min.js"
node tests/threat-smoke.cjs
node tests/crowd-order-smoke.cjs
node tests/glb-integration.cjs
```

Los dos scripts de geometría también aceptan una ruta local a Three.js r128. Las pruebas verifican la ruta de 50 estaciones, el interbloqueo de puertas y marcha, el abordaje simultáneo, cierre manual temprano y tardío, ingreso de la figura, orientación de la aproximación y luces estables, fidelidad del estado de los monitores y el laboratorio usando geometría Three.js real con renderer simulado. Las pruebas adicionales verifican grupos íntegramente anómalos, revelación continua, golpes limitados y carga real de los seis GLB con decodificación de imagen simulada. La integración del render y los FPS requiere una prueba en navegador WebGL real.
