# PARADA 50

Juego indie de terror psicológico en primera persona. El conductor no abandona su asiento: debe alcanzar la estación 50 y rescatar personas sin permitir que las amenazas entren al tren.

## El canal nueve · v0.12

En **Historia**, Vera espera en el refugio. Su voz también se oye desde un vagón vacío. Mara dirige la operación desde Control y Simón vigila el tren. Algunas llamadas cambian si dejaste a alguien en el andén o si desapareció un pasajero.

Hay nueve tramos largos hacia las paradas 2, 6, 11, 16, 22, 29, 35, 42 y 49. Duran de 22 a 30 segundos. El tren sigue en el túnel mientras esperas para responder. Elige con **1 / 2** o toca la opción. Una vez leída la respuesta puedes adelantar el trayecto hasta la aproximación al andén. Las llamadas tienen texto y señales sonoras, sin voces grabadas. El ambiente es procedural (WebAudio, sin archivos): rumor de túnel según la velocidad, zumbido de fluorescente en el andén, murmullo de pasajeros que crece con los rescatados y baja con las desapariciones, estática del canal 9, zumbido de la UV que cae con la batería, chirrido de frenada, gotas en andenes vacíos y corte de silencio tras el golpe a la puerta.

Cada respuesta se registra en la bitácora de pausa y de fin de viaje. Hay doce escenas posibles y cinco desenlaces. La confianza y las pruebas modifican las opciones posteriores. Cada guardia impide una desaparición, cada plaza de aislamiento contiene a un intruso al llegar al refugio y los cambios de alimentación afectan al consumo o al máximo de la batería durante las paradas indicadas. Los aislamientos se cuentan al final y no devuelven a quienes ya desaparecieron.

**Ruta rápida** conserva los trayectos cortos y el mismo manifiesto de 50 paradas, sin transmisiones ni ventajas narrativas.

## Misión de rescate

La primera trampa tras un grupo de civiles aparece en la parada 3 o 4. Escucha los pasos para estimar la distancia y la velocidad. El contador solo incluye a quienes ya se ven en el andén. Si cambias de pestaña, la simulación se pausa hasta que decidas continuar.

La purga requiere la puerta completamente abierta. Si el intruso vuelve a entrar, conserva el tiempo acumulado a bordo. El informe final permite revisar las 50 paradas, incluidos los nuevos infiltrados, los desaparecidos, las purgas fallidas y los reingresos. Cada civil que subió cuenta en su parada de origen. El total a salvo descuenta las desapariciones posteriores y la meta original permanece fija.

La partida principal se juega exclusivamente desde la cámara frontal de la puerta. Cada nueva partida prepara por adelantado el manifiesto de las 50 estaciones y la meta de rescate coincide exactamente con la cantidad variable de civiles de ese manifiesto. El botón inicial arranca el tren; los controles durante la partida son **Cerrar puerta**, **Luz UV** y **Purga UV**.

- El tren viaja, frena y abre las puertas de forma automática. El cierre físico tarda hasta 1.05 s; cuando termina, el tren empieza a acelerar sin otra orden. Si quedaron solamente impostores fuera, el más cercano corre tras el tren, alcanza la puerta y da un golpe durante la salida. El cierre no se reabre y no hay cortes de cámara ni jumpscares.
- Hay 50 estaciones numeradas por recorrido. El orden cambia en cada partida: 5 grupos de civiles, 5 de solo civiles con un monstruo rápido detrás de ellos (si te relajas tras que suban, entra), 10 mixtos, 5 completamente falsos, 5 con carreras, 5 vacías, 5 que parecen vacías y viene un civil corriendo, 5 que parecen vacías y viene un monstruo corriendo y 5 infestadas que se atraviesan sin detenerse ni abrir las puertas. La primera es tranquila y la última es jugable. Los humanos no aparecen detrás de un impostor que se acerca. Las personas pueden tener marcha inusual sin ser impostores.
- Las estaciones infestadas muestran una multitud de ocho criaturas y marcas de emergencia durante el paso. La ruta mantiene el desplazamiento lateral de las estaciones, los módulos de túnel texturizados, conducciones, luminarias y parallax; la velocidad acompaña la aceleración y frenada sin sustituir instantáneamente la escena.
- La UV es una iluminación violeta localizada en la puerta: los materiales de la piel y ojos reaccionan con fluorescencia más intensa en los impostores, visible especialmente de cerca. Se conservan albedo y texturas; no se usa la falsa visión térmica en este modo. La UV consume 24 puntos de batería por segundo (aprox. 4,2 s desde 100%): hay que usarla en ráfagas. Al apagarla se recarga a 11 puntos/s tras una pausa de 1,1 s; al agotarse, se bloquea hasta recuperar el 35%. Se apaga automáticamente al iniciar el trayecto siguiente; se puede seguir usando durante la salida de emergencia.
- Los seis GLB originales se reutilizan con movimiento adaptativo de espera, marcha, carrera, anomalía y golpe. Después de sellar cada parada, el informe muestra civiles rescatados y abandonados. El HUD conserva la meta, los supervivientes a salvo, las personas abandonadas y las desaparecidas a bordo. Una infiltración no termina la partida inmediatamente: cada tercer paso de estación puede provocar una desaparición por vagón infectado; la pérdida reduce el total a salvo y se comunica sin mostrar ataques. Los infiltrados se revelan en el resultado final. El objetivo completo requiere salvar todos los civiles del manifiesto y llegar sin infiltrados. Temporalmente se admiten pasajeros de pie sin límite de asientos para que la ruta de 50 estaciones siga siendo jugable sin gestión de vagones. No se muestran avisos que etiqueten un individuo como monstruo.
- **Purga UV (F o botón, 45% de batería, una vez por parada):** en una parada con puertas abiertas, inunda el vagón de UV y expulsa a un infiltrado al andén; tratará de volver a entrar, así que hay que cerrar la puerta tras él. Si no había infiltrado, la batería se quema igual. El tren viaja más rápido entre paradas, la iluminación de estación es más oscura y el golpe a la puerta al salir sacude más fuerte.
- Cabina, cámaras de vagones, exterior, térmica, desacoplar y navegación manual permanecen implementados, pero ocultos y sin atajos activos en la partida normal. Cinco perfiles de iluminación ambiental varían el color y la intensidad de las estaciones, independientemente del tipo de grupo. El movimiento del tren, el cierre y los golpes producen temblores breves, desactivados si el dispositivo solicita reducir el movimiento.

## Prueba

[Versión de GitHub Pages](https://jabreusic.github.io/50-paradas/) (si GitHub Pages está configurado para publicar esta rama).

También puedes servir la carpeta completa con `python -m http.server 8000` y abrir `index.html`. Three.js r128, GLTFLoader y SkeletonUtils se cargan localmente desde `laboratorio-humanos/vendor/`. Se precargan los seis GLB (aprox. 27 MB) antes de arrancar. Si falla la descarga, el menú avisa y conserva los personajes procedurales de respaldo; estos no tienen toda la deformación progresiva de los GLB. Se recomienda jugar en horizontal en el móvil; todos los controles principales tienen botones táctiles.

| Control | Acción |
| --- | --- |
| E / Espacio o botón Cerrar puerta | Sellar y salir automáticamente |
| U / T o botón Luz UV | Encender/apagar la inspección ultravioleta |
| F o botón Purga UV | Expulsar a un infiltrado al andén (45% de batería, en parada con puertas abiertas) |
| P, Esc o botón de pausa | Pausar o continuar la ruta |
| 1 / 2 o botones de la transmisión | Responder a la radio en Historia |

## Laboratorio sin amenazas

El menú normal oculta la entrada al laboratorio. Abre `index.html?lab=interior`. Mantiene el tren quieto, presenta cuatro canales con 0, 2, 4 y 6 pasajeros, y una persona de muestra en la estación. Permite abrir y cerrar las puertas, observar ambos monitores y probar las cámaras sin abordar ni iniciar amenazas.

### Laboratorio de humanos y humanoides

Abre [el laboratorio de modelos](https://jabreusic.github.io/50-paradas/?lab=humanos&v=07). Permite comparar seis muestras con luz estable: tres humanos, una marcha asimétrica y dos anomalías ya existentes. Alterna **Otro modelo** y **Probar marcha** (animación en el sitio). No hay amenazas, abordajes, persecuciones ni progreso de la ruta.

### Laboratorio independiente de Astra

El [laboratorio original](https://jabreusic.github.io/50-paradas/laboratorio-humanos/) permanece intacto y continúa sirviendo para comparar humanos y humanoides, movimiento, anatomía y expresiones de forma aislada. Los modelos y sus licencias están en `laboratorio-humanos/modelos/` y `laboratorio-humanos/licencias/`.

## Arquitectura y alcance

- `train-interior.js`: cabina funcional, instrumentos, dos monitores físicos y vagón procedural.
- `station-inspection.js`: máquina de estados de viaje, apertura, abordaje y cierre, generación y animación de pasajeros, cámara frontal y estación.
- `radio-story.js`: escenas, decisiones, ventajas, bitácora y desenlaces de Historia.
- `dispatch.css`: menú, HUD, mapa de línea y transmisiones.
- `passenger-motion.js`: adaptación de la marcha, postura, expresiones y cinemática del laboratorio original para la partida.
- `human-passengers.js`: carga de GLB, clones con esqueletos independientes, geometría/texturas compartidas, modo UV, térmica de laboratorio y reutilización de recursos.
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
node tests/automatic-route-smoke.cjs
node tests/rescue-mission-smoke.cjs
node tests/tension-v09-smoke.cjs
node tests/door-safety-smoke.cjs
node tests/radio-story-smoke.cjs
node tests/glb-integration.cjs
```

Los dos scripts de geometría también aceptan una ruta local a Three.js r128. Las pruebas verifican la ruta de 50 estaciones, el interbloqueo de puertas y marcha, el abordaje simultáneo, cierre manual temprano y tardío, ingreso de la figura, orientación de la aproximación y luces estables, fidelidad del estado de los monitores y el laboratorio usando geometría Three.js real con renderer simulado. Las pruebas adicionales verifican grupos íntegramente anómalos, revelación continua, golpes limitados y carga real de los seis GLB con decodificación de imagen simulada. Se verifica además la ruta automática completa, el golpe mientras el tren se aleja, los nueve tipos de estación, los saltos sin apertura, el túnel móvil, bloqueo de cámaras y fluorescencia reversible de los GLB. La prueba de cierre compara cuatro intervalos de fotograma y simula cien rutas completas con decisiones perfectas. Para evaluar los FPS hace falta medir en el dispositivo de destino.
