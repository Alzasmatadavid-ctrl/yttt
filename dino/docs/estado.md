# Estado de EMPÍREO: SURVIVAL

Qué está diseñado, implementado, probado y terminado. Se actualiza con cada entrega.

- **D** diseñado · **I** implementado · **P** probado con una prueba automática · **T** terminado (probado también en un móvil real)
- Nada está en **T** todavía: falta medir en un iPhone y en un Android.

| Sistema | Estado | Qué falta |
|---|---|---|
| **Entrada** | | |
| Enlace sin cuenta ni correo | P | |
| Pantalla completa | I | comprobarla en iPhone desde la pantalla de inicio |
| Nueva partida, continuar, guardar, ocho huecos | P | |
| Creador de personaje: cuerpo, cara, pelo, ropa, colores | P | |
| **Mundo** | | |
| Mapa de 6 × 6 km, 9 regiones naturales, ríos, lagos, volcán, nieve | P | |
| Día, noche, lluvia, tormenta, nieve, niebla | P | |
| Doce cuevas con murciélagos y viajeros del tiempo | P | volver a mirar los murciélagos tras el último cambio |
| Islas sobre las nubes | P | |
| Mar de bruma y regla de la altura | D | |
| Mapa y minimapa | P | |
| **Supervivencia** | | |
| Hambre, sed, sueño, calor y frío, heridas, enfermedad | P | |
| Recolectar, talar, picar, pescar | P | |
| Fabricar (27 recetas), fuego, banco y forja | P | |
| Construir por piezas y por planos | P | materiales especiales de zonas peligrosas |
| **Movimiento** | | ver `movimiento.md` |
| Parkour, escalada, cuerdas, tirolinas, gancho | P | |
| Tres rutas y circuito con tiempo | P | |
| Abrir ventanas, correas en vuelo | D | |
| **Dragones** | | |
| 29 linajes con cuerpo, voz y aliento propios | P | |
| Vínculo sin objeto mágico: confianza, afinidad y prueba | P | |
| Crianza desde el huevo | P | |
| Volar, aterrizar, combatir en el aire, silla y arnés | P | |
| Trepar por su costado para montar | P | |
| **Animales** | | ver `bestiario.md` |
| 350 especies en 3D, con zona, dieta y conducta | P | |
| Domesticar, montar, criar, poner nombre, silbar | P | crías de los animales domésticos |
| 30 criaturas originales con don propio | P | |
| **Personas** | | |
| Habitantes con casa, oficio, horario, carácter y memoria | P | |
| Conversar, regalar, contratar, reclutar hasta dos | P | |
| Alarma: testigos, guardias, huida | P | comprobarla entre dos móviles |
| Enemigos humanos organizados | D | campamento de saqueadores |
| **Reinos** | | |
| Seis reinos con capital, gobierno, economía y guerras | P | |
| Cinemática al descubrir cada reino y presentación de regiones | P | |
| Sucesos en poblaciones | P | sucesos fuera de las poblaciones |
| Comprar, alquilar, restaurar, mejorar y vender | P | |
| Interiores de varias plantas | P | |
| Comprar o fundar aldeas, gestionarlas y verlas crecer | P | |
| De superviviente a gobernante | P | |
| Asedios y conquistas que se juegan | D | |
| **Juntos** | | |
| Dos móviles con un código o un enlace | P | más de dos personas |
| Creativo en línea con caballos y dragones | P | |
| Reconexión y copia de lo construido | P | |
| Clanes con baúl común | I | probar el baúl con la conexión nueva |
| Permisos por propiedad | P | |
| Comercio entre jugadores | I | regalos sí; falta el trato con contrapartida |
| PvP optativo | I | probarlo con dos móviles reales |
| Servidor que arbitre | D | necesita una base de datos en la cuenta de quien dirige |
| **Rendimiento** | | |
| Cuatro calidades y ajuste automático | P | |
| Botón Medir y registro de la partida | P | la captura del iPhone |

## Fallos conocidos

1. La hierba alta tapa en parte a los animales pequeños que se montan.
2. En algunos cuerpos, la ropa larga se arruga sobre la grupa del caballo.
3. La memoria del navegador ronda los 900 MB en calidad alta; falta ver cómo lo lleva un iPhone.
4. Las láminas de alas plegadas de algún dragón abultan más de la cuenta.
5. En un punto del peñasco del patio, el cuerpo entra en la roca durante un instante.

## Lo que no se puede comprobar desde aquí

- Fps, temperatura y batería de un móvil real.
- Dos móviles en redes distintas.
- El análisis automático de seguridad: necesita una clave que no está configurada.
