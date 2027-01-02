# Movimiento vertical: escalada, parkour y dragones

Documento de producción del sistema de movimiento (PDF «Especificación maestra», secciones 1 a 16).
El PDF pedía Unreal Engine 5. Después se decidió hacerlo todo aquí, sin motor externo, así que cada pieza de UE5 tiene su equivalente propio (apartado 2).

**Cómo leer los estados**

| Marca | Significa |
|---|---|
| **D** | Diseñado: está decidido y escrito, sin código |
| **I** | Implementado: hay código que se ejecuta en el juego |
| **P** | Probado: una prueba automática lo recorre y comprueba el resultado |
| **T** | Terminado: probado además en un móvil de verdad por quien dirige el proyecto |

Hoy **nada está en T**: falta la medición en iPhone. Lo que sigue dice la verdad de cada punto, también lo que falla.

---

## 1. Diseño del movimiento (para el GDD)

**Fantasía.** Todo lo que se ve se puede usar: murallas, torres, árboles, riscos, tejados y el costado del propio dragón.

**Reglas que no se rompen**

1. Manda la intención. Si hay un agarre válido al alcance, se agarra. Si no, la caída sigue: nunca hay teletransporte.
2. El juego avisa de lo que hará el botón, pero no escala solo. Dirección, ritmo, ruta y riesgo son de quien juega.
3. Una superficie lisa no se trepa. Solo sirve su borde.
4. Cansarse tiene solución: una repisa descansa, el suelo también.
5. Ningún equipo es obligatorio para recorrer el mapa. Guantes y gancho facilitan, no abren puertas cerradas.

**Catálogo**

| Grupo | Movimientos | Estado |
|---|---|---|
| Base | andar, trotar, correr, agacharse, andar agachado, frenar, girar | P |
| Salto | vertical, largo, de carrera, entre plataformas, a una cornisa, desde una cornisa | P |
| Parkour | pasar por encima, subirse, pasar por debajo, deslizarse, rodar al caer, cruzar ventanas, equilibrio en vigas | P |
| Escalada | agarrarse, colgarse, subir, bajar, ir de lado, doblar esquinas hacia dentro y hacia fuera, coronar, soltarse, volver a agarrarse | P |
| Travesía | saltar entre agarres, cuerdas y cadenas con balanceo, tirolina, salto desde la pared | P |
| Gancho | lanzarlo desde abajo, fijarlo en un borde, subir, bajar y recogerlo; lo usa también quien juega contigo | P |
| Dragones | trepar por el costado hasta la silla, resbalar al bajar, que te recoja en plena caída | P |
| Combate | ataque desde arriba, golpe por sorpresa, ruido según la prisa, el clima y el suelo | P |
| Abrir ventanas cerradas | hoy solo se cruzan las que ya están abiertas | D |
| Agarrarse a las correas en vuelo | | D |
| Infiltrarse entre patrullas enemigas | necesita el campamento de saqueadores | D |
| Escalar por grietas con postura propia | hoy la grieta se trepa como roca | D |

---

## 2. Arquitectura

Cada capa es un archivo y solo conoce a la de abajo. Todo es JavaScript ejecutado en el navegador.

```
 botones y joystick      input.js
        │
 qué haría el botón      climb.js  → look(), press()
        │
 qué hay delante         holds.js  → cast(), ledges(), tops(), room(), inside()
        │
 mover el cuerpo         hero.js (a pie y en el aire) · climb.js (pared, borde, cuerda) · subir.js (montura) · gancho.js
        │
 postura                 humanAnim.js + createLimbs() → manos y pies en la superficie
        │
 red                     net.js → modo, velocidad e inclinación; cada móvil calcula las manos
```

| Lo que pedía el PDF (UE5) | Lo que hay aquí | Archivo |
|---|---|---|
| Componente de movimiento vertical reutilizable | `createClimb(ctx, h)`; el cuerpo de otro móvil usa `createClimber()` | `climb.js` |
| Capa de detección | consultas contra cajas, conos, mallas y terreno | `holds.js` |
| Selección contextual | `C.look()` devuelve pasar, subirse, alcanzar, trepar, cuerda o tirolina | `climb.js` |
| Motion Warping | cada gesto calcula su camino hasta el borde real | `go()`, `mantle()`, `vault()` |
| IK de manos y pies | cuatro apoyos fijados a la pared que se sueltan de dos en dos | `createLimbs()` |
| Gameplay Tags de superficie | tabla `SURF` | `holds.js` |
| Enhanced Input | táctil, teclado y botones que se recolocan | `input.js`, `ui.js` |
| Telemetría | registro de la partida, en el propio móvil | `medida.js` |
| Validación en servidor | **no hay servidor que arbitre**; ver apartado 9 | `net.js`, `api/ws.js` |

---

## 3. Estados y transiciones

```mermaid
stateDiagram-v2
    [*] --> Suelo
    Suelo --> Aire: saltar / borde
    Suelo --> Gesto: pasar, subirse, trepar
    Suelo --> Deslizar: esquivar corriendo
    Suelo --> Rodar: esquivar
    Suelo --> Nadar: agua
    Suelo --> Subiendo: montar
    Aire --> Suelo: aterrizar
    Aire --> Rodar: caída larga con impulso
    Aire --> Gesto: agarre al alcance
    Aire --> Cuerda: cuerda al alcance
    Aire --> Montado: el dragón te recoge
    Aire --> Golpe: atacar cayendo
    Golpe --> Suelo
    Gesto --> Pared: agarre
    Gesto --> Colgado: borde
    Gesto --> Suelo: coronar
    Pared --> Colgado: borde sin sitio arriba
    Pared --> Gesto: coronar, esquina, impulso
    Pared --> Aire: soltarse, saltar, sin fuerzas
    Pared --> Suelo: llega abajo
    Colgado --> Gesto: subirse, esquina, seguir por encima
    Colgado --> Aire: soltarse, sin fuerzas
    Cuerda --> Aire: saltar
    Cuerda --> Gesto: coronar
    Cuerda --> Suelo: llega abajo
    Tirolina --> Aire: soltarse
    Suelo --> Tirolina: enganche
    Subiendo --> Montado: llega a la silla
    Subiendo --> Aire: la montura se va
    Montado --> Bajando: bajar
    Bajando --> Suelo
```

| Nombre del PDF | Aquí |
|---|---|
| Grounded, Walk, Sprint, Crouch | `h.ground`, `h.speed`, `h.running`, `h.crouch` |
| Jump, Fall, Landing | `h.vel.y`, `h.fall`, `h.land` |
| Vault, Mantle | `C.mode = 'move'`, `C.move.kind = 'vault' / 'mantle'` |
| Climb, Hang, LedgeTraverse | `C.mode = 'wall' / 'hang'` |
| Balance, Slide, Roll | `h.beam`, `h.skid`, `h.roll` |
| RopeSwing, Zipline | `C.mode = 'rope' / 'zip'` |
| Mounted | `h.ride`, y `h.board` mientras sube o baja |

---

## 4. Superficies y reglas de agarre

Coste: cuánto cansa respecto a la piedra labrada. Ritmo: a qué velocidad se sube.

| Superficie | Se trepa | Coste | Ritmo | Notas |
|---|---|---|---|---|
| Sillar | sí | 1 | 1 | |
| Piedra de campo | sí | 0,85 | 1,06 | la más cómoda |
| Ladrillo | sí | 1,08 | 0,95 | |
| Roca natural | sí | 0,9 | 1 | riscos, peñascos y rocas del mapa |
| Corteza | sí | 1 | 1 | ocho clases de árbol |
| Tronco | sí | 0,92 | 1,05 | |
| Viga | sí | 0,95 | 1 | |
| Tabla | sí | 1,12 | 0,95 | |
| Entramado | sí | 1,1 | 0,95 | |
| Paja | sí | 1,3 | 0,85 | |
| Ladera de tierra | sí | 1,1 | 0,9 | solo si pasa de unos 46° |
| Hielo | sí | 2 | 0,6 | |
| Pared encalada, lisa, teja, pizarra, tela, cristal, hierro | no | – | – | solo su borde |

**Medidas**

| Acción | Altura | Condición |
|---|---|---|
| Pasar por encima | 0,42 a 1,36 m | a la carrera y con menos de 1,15 m de fondo |
| Subirse | 0,62 a 2,5 m | tiene que caber el cuerpo arriba |
| Alcanzar un borde de un salto | hasta 3,42 m | |
| Trepar | sin límite | mientras dure el agarre |

**Agarre.** Va de 0 a 100 y es distinto del aguante de correr. Por debajo de 25 avisa; en 0 se suelta y hay 1,5 s sin poder agarrarse. Lo multiplican:

| Motivo | Efecto |
|---|---|
| Superficie | el coste de la tabla |
| Lluvia | hasta +45 % |
| Tormenta al aire libre | +12 % |
| Frío intenso | +25 % |
| Hemorragia | +30 % |
| Menos de 35 de vida | +20 % |
| Peso de piedra, hierro, leña y peto | hasta +22 % |
| Guantes de agarre | −30 % |
| Habilidad de aguante | −7 % por nivel |

---

## 5. Animaciones

Ninguna viene de un archivo: se calculan al momento para que manos y pies caigan donde está la pared. Por eso no hace falta comprar ni importar nada.

| Prioridad | Movimiento | Estado |
|---|---|---|
| 1 | andar, correr, saltar, caer, aterrizar | P |
| 1 | trepar, colgarse, ir por la cornisa | P |
| 1 | subirse, pasar por encima | P |
| 2 | esquinas, coronar, seguir por encima de una repisa | P |
| 2 | cuerda, cadena, tirolina | P |
| 2 | deslizarse, rodar, equilibrio | P |
| 2 | subir y bajar de la montura por el costado | P |
| 3 | lanzar el gancho, ataque en caída | I |
| 3 | resbalar y recuperar el agarre | I, comparte postura con caer |
| 4 | sacudirse las manos al descansar, mirar abajo colgado | D |

---

## 6. Controles

| Acción | Móvil | Teclado |
|---|---|---|
| Moverse | joystick izquierdo | WASD o flechas |
| Mirar | arrastrar en el otro lado | ratón |
| Correr | joystick más allá del borde | Mayús |
| Saltar, agarrarse, pasar, subirse | botón de salto; cambia de nombre según lo que haría | Espacio |
| Esquivar, deslizarse, soltarse de la pared | botón de esquivar | C |
| Agacharse | mantener esquivar | mantener C |
| Atacar, también cayendo | botón grande | clic |
| Usar, montar, gancho, hablar | botón de acción, con su nombre | E |
| Cambiar de arma | botón de arma | Q |
| Aterrizar, desmontar | botones de vuelo | F, X |

En **Ajustes** se cambia sensibilidad, tamaño, opacidad y sitio de cada botón, y hay modo zurdo. Estado: **P** en 844 × 390 px.

---

## 7. Cámara

- Tercera persona como vista principal; segunda y primera, a elección.
- Trepando se aleja y se coloca para ver el siguiente agarre.
- Nunca entra en una pared: si algo se pone en medio, se acerca; lo que estorba se vuelve translúcido.
- En interiores acorta la distancia.
- Comprobado en 1.020 fotogramas de escalada: nunca dentro de un muro y el personaje siempre visible. **P**

---

## 8. Zona de pruebas

El patio de adiestramiento de Faro Mayor tiene todo lo que pide la sección 13: muros de tres alturas, torre con esquinas hacia dentro y hacia fuera, tejados unidos, peñasco con repisas, roble trepable, cuerda, cadena, tirolina, ventana, barandilla, viga estrecha, andamio, montón de heno y rosa de aterrizaje para dragones. **P**

| Ruta | Por dónde | Tiempo medido |
|---|---|---|
| Fácil | andamio, galería y pasarela | 43,6 s |
| Media | muros, viga y cornisas | 34,2 s |
| Difícil | la torre a mano | 32,8 s |

Las tres llegan arriba sin saltos de posición y sin engancharse donde no toca. Hay campana de salida y de llegada, medallas de oro (40 s), plata (58 s) y bronce (85 s), y la primera vez se ganan los guantes de agarre.

---

## 9. Red

| Qué | Cómo | Estado |
|---|---|---|
| Posición y postura | unas 10 veces por segundo de cerca, menos de lejos | P |
| Escalada | modo, velocidad en la pared, inclinación y borde; las manos las calcula cada móvil | P |
| Gancho | se manda al ponerlo y al recogerlo; las dos personas suben por él | P |
| Montar | quien mira ve el ascenso por el costado | P |
| Retraso y pérdidas | probado con 160 ms de ida, 90 ms de variación y 5 % de mensajes perdidos | P |
| Límites | la sala corta a quien envía demasiado; los mensajes con datos imposibles se rechazan y se cuentan | P |
| **Servidor que arbitre** | **no existe** | D |

**La limitación, sin rodeos.** Hoy la sala solo reenvía mensajes. Cada móvil decide lo suyo y desconfía de lo ajeno, pero nadie comprueba desde fuera que una persona no haga trampas. Sirve para jugar con gente de confianza. Para desconocidos hace falta un servidor que lleve la cuenta, con base de datos.

| Opción | A favor | En contra |
|---|---|---|
| Seguir así | sin coste y ya funciona | no hay protección real contra trampas |
| Servidor que revisa lo importante (propiedades, monedas, dragones) y deja el movimiento a cada móvil | protege lo que duele perder | necesita base de datos y una cuenta anónima por móvil |
| Servidor que simula todo | la mayor protección | coste mensual alto y meses de trabajo |

Recomendación: la segunda.

---

## 10. Pruebas

Se ejecutan en un navegador real, moviendo el joystick y los botones, a 30 y a 60 pasos por segundo.

| Grupo | Qué recorre | Resultado |
|---|---|---|
| Base y parkour | marcha, salto, barandilla, tres muros, viga | 43 de 43 |
| Escalada | torre, cornisas, coronar, descolgarse, soltarse, impulso, cadena | 58 de 58, a 30 y a 60 |
| Patio | tejados, ventana, peñasco, andamio, heno, árbol, cuerdas, tirolina | 74 de 75 a 30 |
| Circuito | las tres rutas con cronómetro | 7 de 7 |
| Superficies | 22 paredes encaladas rechazadas, ocho clases de árbol, rocas del mapa | sin fallos |
| Gancho, caída, sorpresa y ruido | lanzar, subir, bajar, recoger, golpear al caer | sin fallos |
| Montar | los dragones y los animales con silla, subir y bajar | 108 de 108 y 60 de 60 |
| Primer vuelo | los 37 dragones salvajes, del encuentro a volar | 37 de 37 |
| Dos móviles | trepar, colgarse, gancho y montar vistos desde el otro | sin fallos |

**Móviles de verdad**

| Aparato | Estado |
|---|---|
| iPhone de quien dirige el proyecto | pendiente: botón **Medir** |
| Android de gama media | pendiente |
| Android de gama de entrada | pendiente |
| Sesión de 30 minutos (temperatura y batería) | pendiente |

Objetivos por perfil: entrada 30 fps, media de 45 a 60, alta de 60 a 120 si la pantalla y la temperatura lo permiten. Los 120 son una meta condicionada, no una promesa.

---

## 11. Fallos conocidos

1. En un punto del peñasco, el cuerpo entra un poco en la roca durante 0,17 s.
2. Cada móvil puede tardar medio segundo en ver lo que hace el otro; con mala red, casi uno.
3. La acacia no se puede trepar si el tronco nace en un hoyo.
4. Los riscos lejanos solo guardan su cara de arriba: por debajo de un gran saliente no hay agarre.

---

## 12. Lo que sigue, por orden de dependencia

| Nº | Tarea | Depende de | Terminado cuando |
|---|---|---|---|
| 1 | Medir en iPhone y ajustar | – | 30 fps sostenidos en el circuito |
| 2 | Campamento de saqueadores con patrullas | 1 | se puede entrar por tejado o ventana sin que salte la alarma, y también de frente |
| 3 | Enemigos que investigan, trepan o piden refuerzos | 2 | una patrulla sube a buscar a quien la ataca desde arriba |
| 4 | Ventanas que se abren | – | se abre desde fuera colgado y desde dentro de pie |
| 5 | Correas en vuelo | – | se puede agarrar una correa al caer de la silla y volver a subir |
| 6 | Tres rutas en cada capital | 1 | cada una con paso fácil, medio y difícil comprobados |
| 7 | Servidor que revisa lo importante | decisión de quien dirige | nadie puede quedarse una propiedad ajena con un mensaje falso |

---

## 13. Riesgos

| Riesgo | Probabilidad | Impacto | Respuesta |
|---|---|---|---|
| El iPhone no llega a 30 fps en la fortaleza | media | alto | calidad automática, menos vegetación y sombras más cortas |
| El móvil se calienta en sesiones largas | media | medio | tope de fps y resolución dinámica ya activos; falta medir |
| Geometría nueva sin bordes claros | media | medio | las piezas de construcción ya llevan material y cima |
| Trampas en partidas con desconocidos | alta si se abre al público | alto | servidor del punto 7 antes de abrir |
| Safari cambia algo del navegador | baja | medio | pruebas antes de cada publicación |

---

## 14. Qué es cada cosa

- **Documentación:** este archivo y `diseno.md`.
- **Código en marcha:** `climb.js`, `holds.js`, `hero.js`, `subir.js`, `gancho.js`, `ropes.js`, `course.js`, `patio.js`, `medida.js`, `net.js`.
- **Pseudocódigo:** ninguno.
- **Necesita recursos externos:** nada en movimiento. El servidor del apartado 9 sí necesita una base de datos.

## 15. Cómo probarlo

1. Abre el enlace del juego y crea una partida en modo creativo.
2. Ve a Faro Mayor; el patio está al entrar, a la izquierda.
3. Toca la campana de salida y busca tu ruta.
4. En **Ajustes → Registro** se ven intentos, agarres, caídas y fluidez.
