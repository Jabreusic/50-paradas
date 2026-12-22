# PARADA 50 · Laboratorio independiente de pasajeros

## Abrir

La edición autónoma Parada50-Laboratorio.html se abre directamente en un navegador reciente con WebGL y DecompressionStream. Tiene incrustados los GLB comprimidos y Three.js. El primer arranque puede tardar mientras el navegador procesa el archivo.

Este ZIP contiene la edición fuente. Descomprime la carpeta, ejecuta `python -m http.server 8080` en la carpeta que contiene index.html y visita [el visor local](http://localhost:8080/). Esta edición carga solo la identidad seleccionada por HTTP. No hay servicios externos, telemetría ni conexión con la partida.

## Inspección

1. Selecciona una de las seis fotografías renderizadas y compara **A / B**. A la izquierda está el adulto y a la derecha su variante. Lleva la intensidad a cero para comprobar la base compartida. Prueba un 15–30 % para observar anomalías sutiles.
2. Elige **Marcha** y **Pies**. El suelo se desplaza como una cinta. La vista se divide para mantener la misma cámara en ambas muestras. Pausa, arrastra la barra de tiempo o pulsa el avance de 1/60 s. Espacio alterna la pausa si el foco está fuera de los controles.
3. Prueba **Espera**, **Rostro** y **Andén oscuro**. Se sigue la cabeza de cada sujeto. Cambia la expresión. Los ojos, las cejas, la mandíbula y la boca usan deformaciones faciales. El parpadeo se atenúa con la anomalía.
4. Arrastra para orbitar, usa la rueda o pellizca para acercar y desplaza con el botón derecho o dos dedos. Vuelve a pulsar un encuadre para restaurarlo. **Puerta** utiliza un campo vertical de 63° y una altura de 1,43 m análogos al monitor del juego. **12 m** permite juzgar siluetas con la lente del laboratorio. La lectura en metros mide la separación entre cámara y centro de órbita.
5. En **Giro** se alternan los pies de apoyo. **Sentado** es una pose con respiración y manos sobre el regazo, sin transición de sentarse. Los cambios de movimiento son cortes de inspección.

## Modelos y procedencia

| Expediente | Edad de diseño | Triángulos | Vestuario y pelo | Anomalía principal |
| --- | ---: | ---: | --- | --- |
| Inés | 31 | 39 668 | female_casualsuit01, shoes05, ponytail01 | Cuello ladeado |
| Darío | 43 | 38 398 | male_casualsuit05, shoes02, short01 | Brazo pendular |
| Tomás | 68 | 46 528 | male_casualsuit01, shoes04, short04 | Rodilla invertida |
| Noemí | 52 | 43 982 | toigo_female_double-breasted_suit, shoes03, rehmanpolanski_hair_bun_brown | Torsión del tronco |
| Leo | 24 | 36 984 | male_casualsuit03, shoes06, culturalibre_hair_02 | Paso cruzado |
| Vera | 37 | 41 174 | female_casualsuit02, shoes03, toigo_blunt_bob | Hombro dislocado |

Edades e identidades ficticias. Cada GLB incorpora una malla humana derivada de MakeHuman, ropa, calzado, pelo, ojos, cejas, pestañas, boca, siete objetivos de expresión y 52 huesos. La estatura indicada se mide en reposo hasta la coronilla, con la elevación del calzado. Los materiales metálico/rugosidad combinan albedo, normales para el tejido, tangentes, oclusión horneada por vértice y transparencias para pelo y ojos. La tela se deforma con el esqueleto. Los pliegues están en la geometría y en los mapas de material.

La animación corre en **movimiento.js**. Los GLB abiertos en otro visor muestran la pose de modelado. Las seis variantes usan el mismo vestuario, geometría y texturas que sus equivalentes, con un segundo esqueleto independiente. Modifica los coeficientes de `profiles` para ajustar el cuello, la asimetría, las extremidades y el desfase. No hay clips de captura de movimiento ni simulación física de ropa o cabello. En poses extremas pueden verse intersecciones entre manos, muslos y mangas, o recortes de las tarjetas de pelo. La vista de acercamiento permite evaluar estos límites.

## Arquitectura y aislamiento

Revisión de [Jabreusic/50-paradas, interior-tren](https://github.com/Jabreusic/50-paradas/tree/interior-tren) en modo lectura. En la versión observada, index.html carga Three.js r128 global, train-interior.js y station-inspection.js. El laboratorio de la rama usa pasajeros procedurales y comparte objetos con el flujo del juego. Aquí se conserva r128 global con GLTFLoader, SkeletonUtils y OrbitControls locales. No se ejecutan scripts de la ruta ni se alteran sus recursos.

Para una futura integración, el juego crea actores de forma síncrona con ParadaInspection.makePassenger y consume userData.actor.pose, thermal y dispose. train-interior.js proporciona cctvPassengerSprites y seatPositions. Habría que precargar los GLB, vincular avance y velocidad real al ciclo, ajustar los asientos y resolver el material térmico por instancia. Esta entrega deja intactos esos puntos. Ningún archivo se debe copiar sobre el index.html del juego.

## Rendimiento y pruebas

**Auto** aplica el perfil móvil en pantallas estrechas o con puntero táctil. **Móvil** limita la densidad a 1,15, utiliza sombras de contacto y omite la pasada suave de pelo y el interior de la boca a distancia. **Alta** llega a 1,75 y usa sombras de 1024 px. Se comparten geometrías y texturas en A/B y se liberan al cambiar de identidad. La pausa evita redibujar una escena estática.

La barra muestra FPS de la vista activa, triángulos de una identidad, llamadas de dibujo, texturas residentes según Three.js, estimación en MiB y, cuando hay espacio, peso GLB y triángulos dibujados con pasadas adicionales. La estimación suma atributos, índices, deformaciones y texturas RGBA con mipmaps. Excluye copias del navegador, código, búferes de pantalla, cachés, sombras y memoria del controlador. No mide la VRAM total. El HTML autónomo mantiene además los seis archivos comprimidos en memoria.

- Los seis informes en verificacion proceden de gltf-validator y registran cero errores y cero advertencias por archivo.
- El visor se probó en Chromium con SwiftShader. Se revisaron los seis pares en primer plano, cuerpo y asiento, la marcha, la carrera, el giro, los pies, los encuadres y la iluminación. Se comprobó el diseño de 393 × 851 y el archivo autónomo sin peticiones HTTP. No se midieron FPS en un Poco X7 Pro ni en una GTX 1070 físicos.
- Con el visor cargado, ejecuta `await comprobarApoyos()` en la consola. El resultado se incluye en apoyos.json. Hay seis expedientes, dos intensidades extremas y seis movimientos, con 121 instantes por ciclo, incluidos ambos extremos. Se evalúan los vértices de la suela situados a menos de 38 mm del suelo en reposo, transformados por el esqueleto. Para el desplazamiento se sigue un vértice rígido por pie y se compensa la velocidad de la cinta. Es una prueba geométrica por muestreo sobre suelo plano.
- En el JSON, i identifica al pasajero desde cero, j es 0 para humano y 1 para la anomalía al 100 %, N es el número de intervalos. drift es el desplazamiento máximo entre muestras consecutivas de apoyo, ground es el máximo error de altura en apoyo y low es la penetración mínima firmada durante el ciclo. Las distancias están en metros. contacts cuenta muestras de apoyo de ambos pies.
- Para comparar equipos, mantén fija la resolución, el perfil, el pasajero, el modo A/B y la animación. Espera a que termine la carga y observa los FPS durante 30 segundos en primer plano. Repite en vista individual y en A/B. Los resultados del laboratorio no predicen por sí solos el coste de llenar cuatro vagones.

## Derechos y reproducción

- [MakeHuman y MPFB](https://static.makehumancommunity.org/about/license.html) distribuyen sus recursos centrales bajo CC0 1.0. Las mallas, pieles, pesos, expresiones y accesorios se obtuvieron de [HumanForge, revisión b629cbc](https://github.com/abdulrehman043/humanforge/tree/b629cbc9106f0565c909c4fa15cd91e5c98b38cf/assets/human). El inventario original de licencias está en licencias/LICENSE.ASSETS.md. Solo se usaron recursos identificados como CC0. El traje y el bob comunitarios son de MargaretToigo, el moño es de RehmanPolanski y el pelo corto de Leo es de culturalibre. Estos recursos permiten uso comercial.
- Three.js r128 y sus complementos son MIT. Conserva licencias/Three.txt. HumanForge 0.9.0 se usó en preparación y su aviso MIT está en licencias/LICENSE. No se distribuye el programa MakeHuman ni su código GPL/AGPL.
- Para regenerar, consulta generacion/NOTAS.md. Para modificar el visor bastan los GLB incluidos.
