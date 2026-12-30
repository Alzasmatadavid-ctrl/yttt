# Empíreo: diseño técnico vivo

Estado: [P] pendiente · [E] en curso · [H] hecho · [V] hecho y probado. Sin motor externo: código propio (Three.js + Vite) en el navegador.

## A. Reinos, propiedades y asentamientos (peticiones 1-8 de quien dirige el proyecto)
**Pide:** reinos como ecosistemas persistentes (regiones, ciudades, pueblos, aldeas, fortalezas, habitantes, economía, política, sucesos). Comprar casas, mansiones, castillos, terrenos, granjas, talleres, posadas, minas, canteras, aldeas y territorios. Fundar población desde cero. Cinemática la primera vez que se descubre un reino y presentación corta de cada región. Progresión opcional: superviviente, propietario, constructor, terrateniente, señor de aldea, señor territorial, gobernante. Nada de botones de adorno: lo que falte se marca como pendiente.

- **Construcción:** por piezas (cimientos, paredes, suelos, techos, puertas, ventanas, escaleras, tejados, torres, murallas, defensas) y con planos (se elige diseño y se va levantando con materiales). Madera, piedra, ladrillo, hierro, acero, cristal, tejas y especiales. Varias plantas, desniveles, patios, puentes, caminos, ampliar sin demoler, decorar, guardar y compartir planos.
- **Vida:** agricultores, herreros, comerciantes, guardias que patrullan, nobles, viajeros, cazadores, taberna y mercado; día y noche; fiestas y problemas que se pueden resolver. Reinos que comercian, chocan, cierran fronteras, cambian de gobernante y sufren ataques, y se nota en el mundo.
- **Gestión de aldea:** nuevas casas, población y migración, trabajadores, impuestos, comida, madera, piedra, mercados y rutas, murallas, guardias, caminos, defensa y conflictos. La aldea cambia de aspecto al crecer.
- **Red:** propiedad individual, compartida o de clan; permisos; cofres restringidos; contratos; alquiler; protección; impuestos y mantenimiento; comercio; alianzas; guerras, asedios y conquistas configurables. Nadie se queda con algo ajeno por tocarlo.
- **Rendimiento:** equivalentes de World Partition (trozos y sitios que se abren por cercanía), Data Layers (capas: exterior, interior, gente, cultivos, sucesos), interiores que se cargan al acercarse, asentamientos lejanos con menos detalle, instanciación y simulación simplificada.

**Referencias (32 imágenes):** ciudad amurallada con castillo de agujas sobre un cerro, río y puentes; casas de entramado con zócalo de piedra; tejados de teja, pizarra y paja; empalizadas con torres de madera; trigales, huertos, molinos de viento, pozos, carros, mercados de toldos, muelles; obra a medias con armazón de troncos y pieza fantasma en verde.

### Secciones 1 a 3 (capturas recibidas después)
- **1. Organización:** Reinos (territorios independientes con fronteras, gobernantes y culturas) → regiones (montañas, bosques, costas, llanuras, zonas salvajes) y territorios (de familias, señores o facciones) → ciudades, aldeas, pueblos, fortalezas, puertos y campamentos → propiedades (casas, mansiones, castillos, terrenos, granjas, talleres, edificios construibles).
- **2. Cinemática al descubrir un reino, en ocho partes:** toma aérea del territorio; montañas, ríos, bosques y costas; capital y edificios principales; aldeas, pueblos y fortalezas; castillo o residencia de quien gobierna; colores, estandartes y símbolos; situación política, facciones y conflictos; nombre del reino y de la región. Única para cada reino. Las regiones nuevas llevan una presentación breve. Se puede saltar y volver a consultar desde el mapa (capital, regiones, asentamientos, gobierno, economía, facciones).
- **3. Propiedades:** casa humilde (almacén y descanso), casa de ciudad (más espacio y habitaciones), mansión (grandes habitaciones, servicio, zonas privadas), castillo (defensa, guarnición, estandarte, territorio). Cada una: precio por ubicación, tamaño, estado y prestigio; escritura a nombre de quien compra; interior explorable; muebles y decoración; almacén; cofres seguros; camas; talleres; personal, guardias o trabajadores; mejoras y ampliaciones; protección según las reglas del servidor. Estados: abandonada, en venta, ocupada, dañada, restaurada, mejorada.

### Datos
- `KINGDOMS`: id, nombre, lema, capital, regiones, estilo, gobierno, gobernante, facciones, bienes, relaciones.
- `SETTLEMENTS`: id, reino, tipo (aldea, pueblo, ciudad, fortaleza), x, z, r, estilo, semilla. Los edificios salen de la semilla más lo construido.
- Propiedad: `id` = asentamiento + número; dueño, fecha, precio, permisos. Guardado propio en `save.deeds`; en línea dentro de `land/<yo>`; si dos personas compran lo mismo gana la fecha más antigua y a la otra se le devuelve el dinero.
- Simulación por día de juego, con semilla del mundo: todos los móviles calculan lo mismo sin servidor.

### Pintado
Un único material de arquitectura con textura en capas (sillar, mampostería, encalado, ladrillo, teja, pizarra, paja, tabla, tronco, empedrado, tela). Cada tipo de edificio es una malla instanciada con versión cercana y lejana.

## B. Movimiento vertical (PDF, secciones 1-16)
- `holds.js`: todo lo que se ve es superficie consultable. Cajas y cilindros con material y cima; rocas y riscos por triángulos; terreno por pendiente > 46°.
- Tabla: sillar 1, mampostería 0,9, roca 1, madera 0,85, corteza 0,75, paja 1,2, tela 1,1; hielo, metal, pizarra y cristal no se trepan (solo su borde).
- `climb.js`: correr, saltar, colgarse (2,35 a 3,45 m), saltar por encima (0,45 a 1,35 m y poco fondo), subirse (hasta 2,5 m), trepar libre, ir por la cornisa, esquinas, impulso, salto de pared, bajar resbalando, repisa para descansar, cuerda, tirolina, barra de equilibrio, deslizarse y rodar.
- Cuerpo a 0,34 m de la pared; cuatro apoyos que se agarran a puntos fijos y dan pasos alternos. Manos y pies en la superficie por IK.
- Agarre 0-100 aparte del aguante: firme, cansado, crítico, perdido; 1,5 s para volver a agarrarse. Cuenta material, lluvia, frío, heridas, carga y guantes.
- Botón de saltar contextual (saltar, pasar, subir, colgarse, impulso) y esquivar = soltarse.
- Zona de pruebas de la sección 13 junto a Faro Mayor, tres rutas y circuito con tiempo.
