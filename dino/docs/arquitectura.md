# Arquitectura de EMPÍREO: SURVIVAL

Cómo está hecho el juego, por qué, qué limita cada decisión y en qué orden se construye.
El estado de cada sistema (diseñado, implementado, probado, terminado) está en `estado.md`.

---

## 1. La decisión: un juego de navegador, sin motor externo

| Se necesitaba | Cómo lo resuelve | Límite real |
|---|---|---|
| Android e iOS a la vez | el mismo enlace sirve para los dos; se instala en la pantalla de inicio | en iPhone no hay pantalla completa dentro de Safari: hay que añadirlo a la pantalla de inicio |
| Muchos móviles distintos | mide el aparato al cargar y elige calidad | con poca memoria el navegador puede cerrarlo; falta medir dónde está el límite |
| Hasta 120 fps | el tope se elige en Ajustes: 30, 60, 90 o 120 | Safari suele quedarse en 60 aunque la pantalla dé más |
| Gráficos 3D buenos | Three.js sobre WebGL 2, materiales y sombreadores propios | no hay Nanite ni Lumen, ni los habrá aquí |
| Mundo grande | 6 × 6 km cargados por zonas | más superficie exige cambiar la precisión de las posiciones |
| Jugar en línea desde el principio | sala que reenvía mensajes, sin cuentas | no hay árbitro: ver apartado 6 |
| Que nada se pierda | guardado en el móvil y copia repartida entre quienes juegan | sin base de datos no hay copia central |
| PC después | ya funciona con teclado y ratón | falta un perfil gráfico propio |

**Por qué no una app nativa.** Con un enlace se prueba en segundos, sin tiendas ni instalación. El precio es un techo gráfico más bajo que el de un motor de consola. Si algún día hace falta más, se cambia el dibujado: las reglas, los datos y la red no dependen de él.

**Tamaño.** Unas 11.500 líneas propias. Descarga inicial pequeña; cada dragón, animal y textura baja cuando hace falta.

---

## 2. Capas

```
 Dibujado     main.js · post.js · materials.js · sky.js · water.js · llamas.js
 Mundo        terrain.js · world.js · forest.js · crags.js · towns.js · sites.js · caves.js · islands.js
 Vida         minds.js (dragones) · beasts.js y wild.js (fauna) · crowd.js y folk.js (gente) · alma.js, mentes.js (personalidad y memoria)
 Reglas       life.js (supervivencia) · craft.js · deeds.js (acciones y combate) · corona.js (economía y política) · linajes.js · dones.js
 Propiedad    estate.js · build.js · villa.js
 Personaje    hero.js · climb.js · holds.js · subir.js · gancho.js · humanAnim.js · persona.js
 Red          net.js · link.js · nube.js · social.js · api/ws.js
 Pantallas    ui.js · trato.js · bestiario.js · film.js
```

Las **reglas no dibujan nada** (`corona.js`, `alma.js`, `mentes.js`, `linajes.js` se ejecutan también en las pruebas sin pantalla). Así, si mañana hay servidor, puede usar los mismos archivos.

---

## 3. Mundo por zonas (equivalente a World Partition)

Nada se carga entero. Cada capa tiene su tamaño de celda y su distancia.

| Capa | Celda | Se abre a | Lejos |
|---|---|---|---|
| Relieve | una sola malla que sigue a la cámara | siempre | menos detalle hacia el horizonte |
| Árboles, rocas y recursos | 32 m | unos 130 m | bosque lejano: una imagen de cada árbol |
| Riscos | repartidos al cargar | 90 m con detalle | hasta 950 m simplificados |
| Ciudades y fortalezas | 30 m | 13 a 42 m según calidad | silueta hasta 2,6 km |
| Interiores | una casa | al acercarse a la puerta; de 1 a 4 a la vez | no existen |
| Cuevas | una cueva | al entrar | sustituye al exterior |
| Personas | – | de cuerpo entero, de 3 a 9 a la vez | figura ligera hasta 180 m, todas en un dibujo |
| Animales | manadas | unos 140 m | no existen |
| Dragones | – | de 2 a 5 a la vez, hasta 1 km | punto en el mapa |

Las tareas de abrir y cerrar se reparten en trozos de pocos milisegundos para que no haya tirones.

## 4. Capas de datos (equivalente a Data Layers)

Cada capa se enciende o se apaga sin tocar las demás:

| Capa | Depende de |
|---|---|
| Exterior / cueva | dónde estás |
| Día, noche y clima | la hora del mundo |
| Gente en la calle | hora, oficio y suceso del día |
| Cultivos | estación y dueño del campo |
| Sucesos (feria, incendio, asedio) | día y población |
| Obras de quien juega | tus construcciones |
| Obras de quien juega contigo | lo que llega por la red |

---

## 5. Datos

**Partida** (`localStorage`, ocho huecos, versión 1). Al leerla se limpia: cualquier número fuera de rango vuelve a un valor seguro.

| Bloque | Qué guarda |
|---|---|
| Cuerpo | vida, hambre, sed, sueño, calor, aire, heridas |
| Mochila y equipo | 30 objetos con tope de 9.999 cada uno, herramientas, ropa, baúl |
| Progreso | nivel, habilidades, virtudes, metas |
| Dragón y animales | linaje, nombre, confianza, crianza, orden |
| Vínculos | qué piensa de ti cada dragón salvaje |
| Propiedades | escrituras, estado, permisos, personal, caja |
| Obras | piezas, planos y fase de cada casa |
| Poblaciones y corona | población, comida, impuestos, trabajos, fama, tronos |
| Personas | a quién conoces, qué recuerda cada una, a quién llevas |
| Mundo | lugares vistos, cosas hechas, hora y día |

**Datos fijos** (en el código): 6 reinos, 15 poblaciones, 9 regiones naturales, 12 cuevas, 350 especies, 29 linajes, 37 dragones salvajes, 27 recetas, precios y sucesos.

**Lo que se calcula en vez de guardarse.** Quién vive en cada casa, dónde está a cada hora, los precios, los sucesos y las guerras salen de la semilla del mundo y del día. Dos móviles calculan lo mismo sin mandarse nada.

---

## 6. Red

**Hoy**

```
 móvil A  ──┐                    ┌──  móvil B
            ├──  sala (api/ws)  ──┤
 móvil C  ──┘   solo reenvía     └──  …
```

| Dato | Frecuencia | Quién manda |
|---|---|---|
| Posición, postura, montura | 10 veces por segundo de cerca, 1 o 2 de lejos | cada móvil sobre su personaje |
| Animales y dragones salvajes | según cercanía | el móvil más cercano |
| Golpes, gestos, regalos, gancho | al momento | quien lo hace; quien lo recibe lo comprueba |
| Obras, escrituras y poblaciones | al cambiar | su dueño; nadie más puede escribir en su ficha |
| Compra doble de lo mismo | al encontrarse | gana quien compró antes; a la otra persona se le devuelve el dinero |

Límites de la sala: 200 mensajes por segundo y conexión, 400 KB por mensaje y 40 personas por sala. **No se ha probado con más de dos**, así que 40 es un tope técnico, no una promesa.

**Lo que falta: un árbitro.** Nadie comprueba desde fuera que un móvil no mienta. Entre dos personas que se conocen no importa; en público sí.

**Paso siguiente propuesto**

| Pieza | Para qué |
|---|---|
| Cuenta anónima por móvil | saber que quien escribe es quien dice, sin correo |
| Base de datos | escrituras, monedas, dragones, clanes y obras |
| Servidor que aplica `corona.js` y `linajes.js` | comprar, vender, criar y conquistar se deciden allí |
| Movimiento en cada móvil, con límites de velocidad | respuesta inmediata |

Necesita crear una base de datos en la cuenta de quien dirige el proyecto: es una decisión suya.

---

## 7. Habitantes

| Nivel | Cuándo | Qué hace |
|---|---|---|
| 0 | siempre, en todo el mundo | se sabe dónde estaría por su horario; no cuesta nada |
| 1 | hasta 180 m | figura ligera que anda por las calles |
| 2 | los 3 a 9 más cercanos | cuerpo entero, cara, gestos, trabajo, conversación |
| 3 | con quien hablas | memoria, emociones y decisiones |

La conversación **no usa un modelo de lenguaje**: reconoce lo que dices, responde con frases propias según su carácter y su memoria, y solo puede hacer acciones de una lista cerrada que las reglas comprueban. Es gratis, funciona sin conexión y no puede inventarse recompensas.

---

## 8. Rendimiento

| Perfil | Meta | Nitidez | Sombras | Reflejos | Gente de cuerpo entero | Dragones |
|---|---|---|---|---|---|---|
| Baja | 30 | 1 | no | no | 3 | 2 |
| Media | 60 | 1,35 | sí | no | 5 | 3 |
| Alta | 60 a 90 | 1,7 | sí | sí | 7 | 4 |
| Ultra | 90 a 120 | 2,2 | sí | sí | 9 | 5 |

**Presupuesto por fotograma en calidad alta:** menos de 700.000 triángulos y 200 dibujos. En las capitales se miden de 409.000 a 620.000 triángulos y de 122 a 165 dibujos.

**Si va justo**, el juego baja primero la nitidez y luego apaga, en este orden: rayos de sol, reflejo, brillo, sombras, hierba y maleza. Vuelve a subir cuando sobra margen.

**Sin medir todavía:** fps, memoria, temperatura y batería en móviles reales.

---

## 9. Plan por fases

| Fase | Contenido | Situación |
|---|---|---|
| 1. Base ejecutable | enlace, controles, cámara, calidad automática | hecha |
| 2. Mundo y exploración | mapa, regiones, clima, cuevas, islas, mapa y minimapa | hecha; falta la regla de la altura en la bruma |
| 3. Supervivencia y construcción | hambre, sed, sueño, heridas, fabricar, construir | hecha |
| 4. Reinos y propiedades | seis reinos, compra, obras, aldeas, tronos, cinemáticas | hecha; faltan clanes como dueños, comercio entre jugadores y asedios jugables |
| 5. Dragones y combate | 29 linajes, vínculo, crianza, vuelo, 350 especies | hecha; faltan emboscadas y enemigos humanos organizados |
| 6. Red y persistencia | dos móviles, reconexión, obras compartidas | hecha entre dos; falta el árbitro |
| 7. Optimización | perfiles, ajuste automático | hecha a falta de medir en móviles |
| 8. Pruebas y corrección | pruebas automáticas de cada sistema | continua |

**Primera versión jugable (lo que ya está en el enlace):** crear personaje, sobrevivir, construir, vincularse con un dragón y volar, comprar casa, gobernar una aldea, explorar los seis reinos y jugar con otra persona.

**Para después:** servidor con árbitro, más de dos personas probadas, clanes como dueños de tierras, asedios entre jugadores, tiendas de aplicaciones, perfil de PC.

---

## 10. Cómo se publica y se prueba

- Ejecutar en local: `npm install` y `npm run dev` dentro de `dino/`.
- Pruebas sin pantalla: `node --import ./tests/_url.mjs tests/villas.mjs` (también `corona`, `fortaleza`, `personas`, `almas`).
- Compilar: `npx vite build`.
- Publicar: el proyecto `empireo-survival` toma la carpeta `dino/` de esta rama. La web del Método A90 vive en otro proyecto y no se toca.
