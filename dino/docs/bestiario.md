# Registro del bestiario

Generado por `tools/fauna/medidas.py`. No se edita a mano: sale de los modelos que existen, de los datos del juego y del resultado de la prueba.

**350 de 350 fichas están dentro del juego.** Faltan 0: . Además hay 4 especies que no estaban en el dossier: Tapir, Gacela, Yak, Varano de fuego.

## Qué significa cada columna

- **Modelo, esqueleto y animación**: esculpidos por código (`tools/fauna/`) y movidos por código (`src/beastMoves.js`). No son imágenes ni piezas compradas.
- **IA**: se comporta según su medio, carácter, dieta y horario (`src/beasts.js`, `src/wild.js`).
- **Mapa**: sale sola en su zona.
- **Prueba automática**: `tests/fauna.cjs` la hace aparecer en el juego, la deja vivir, la golpea, la doma, la monta si se puede, la mata y comprueba que nada falla. No juzga si es bonita ni mide los fps de un móvil.
- **Prueba manual**: revisada con fotos y jugando, sin prueba automática propia.

## Lo que todavía no hace ninguna

- Criar entre animales domésticos, poner huevos o hacer nidos (solo los dragones crían).
- Pelear con la persona cuerpo a cuerpo bajo el agua (los tiburones sí muerden).
- Validación por un servidor árbitro: en línea, cada móvil decide sobre lo suyo.
- Medición de fps en un iPhone real.

## Las 350 fichas

| Ficha | Especie | Familia | Modelo | Esqueleto | Animación | IA | Mapa | Prueba | Notas |
|---|---|---|---|---|---|---|---|---|---|
| 001 | Lobo gris | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.272 a 706 triángulos. Se doma y se monta |
| 002 | Zorro rojo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.698 a 726 triángulos. Se doma |
| 003 | Zorro ártico | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.698 a 724 triángulos. Se doma |
| 004 | Lince ibérico | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.760 a 802 triángulos. Se doma |
| 005 | Lince boreal | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.760 a 802 triángulos. Se doma |
| 006 | Leopardo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.694 a 726 triángulos. Se doma |
| 007 | León | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.760 a 754 triángulos. Se doma y se monta |
| 008 | Tigre | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.692 a 722 triángulos. Se doma y se monta |
| 009 | Jaguar | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.270 a 706 triángulos. Se doma y se monta |
| 010 | Puma | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.698 a 724 triángulos. Se doma |
| 011 | Oso pardo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.250 a 702 triángulos. Se doma y se monta |
| 012 | Oso polar | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.576 a 718 triángulos. Se doma y se monta |
| 013 | Oso negro | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.672 a 718 triángulos. Se doma |
| 014 | Hiena manchada | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.686 a 724 triángulos. Se doma |
| 015 | Licaón | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.696 a 726 triángulos. Se doma |
| 016 | Tejón europeo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.676 a 722 triángulos. Se doma |
| 017 | Glotón | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.674 a 720 triángulos. Se doma |
| 018 | Nutria europea | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.688 a 722 triángulos. Se doma |
| 019 | Castor | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.898 a 864 triángulos. Se doma |
| 020 | Jabalí | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.360 a 772 triángulos. Se doma y se monta |
| 021 | Ciervo rojo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.744 a 1.044 triángulos. Se doma y se monta |
| 022 | Gamo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.740 a 1.500 triángulos. Se doma |
| 023 | Corzo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.992 a 864 triángulos. Se doma |
| 024 | Alce | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.708 a 1.538 triángulos. Se doma y se monta |
| 025 | Reno | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.222 a 1.044 triángulos. Se doma y se monta |
| 026 | Bisonte europeo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.810 a 800 triángulos. Se doma y se monta |
| 027 | Búfalo africano | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.412 a 812 triángulos. Se doma y se monta |
| 028 | Caballo salvaje | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 7.320 a 1.958 triángulos. Se doma y se monta |
| 029 | Burro salvaje | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.740 a 752 triángulos. Se doma y se monta |
| 030 | Cabra montés | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.418 a 816 triángulos. Se doma y se monta |
| 031 | Íbice alpino | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.198 a 884 triángulos. Se doma |
| 032 | Oveja muflón | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.264 a 904 triángulos. Se doma |
| 033 | Camello bactriano | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.696 a 724 triángulos. Se doma y se monta |
| 034 | Dromedario | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.268 a 704 triángulos. Se doma y se monta |
| 035 | Llama | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.662 a 720 triángulos. Se doma y se monta |
| 036 | Alpaca | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.652 a 720 triángulos. Se doma |
| 037 | Elefante africano | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 5.564 a 1.184 triángulos. Se doma y se monta |
| 038 | Elefante asiático | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 5.566 a 1.184 triángulos. Se doma y se monta |
| 039 | Rinoceronte blanco | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.930 a 828 triángulos. Se doma y se monta |
| 040 | Hipopótamo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.574 a 720 triángulos. Se doma y se monta |
| 041 | Gorila | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.640 a 718 triángulos. Se doma |
| 042 | Chimpancé | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.650 a 720 triángulos. Se doma |
| 043 | Babuino | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.700 a 726 triángulos. Se doma |
| 044 | Capibara | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 2.444 a 540 triángulos. Se doma y se monta |
| 045 | Liebre europea | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.676 a 722 triángulos. Se doma |
| 046 | Conejo europeo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.674 a 720 triángulos. Se doma |
| 047 | Erizo europeo | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 10.848 a 3.254 triángulos. Se doma |
| 048 | Ardilla roja | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 3.690 a 724 triángulos. Se doma |
| 049 | Murciélago grande de herradura | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.440 a 1.414 triángulos. Se doma |
| 050 | Pangolín | Mamíferos terrestres | sí | sí | sí | sí | sí | automática | De 4.780 a 1.278 triángulos. Se doma |
| 051 | Águila real | Aves | sí | sí | sí | sí | sí | automática | De 5.628 a 1.472 triángulos. Se doma |
| 052 | Águila calva | Aves | sí | sí | sí | sí | sí | automática | De 5.628 a 1.472 triángulos. Se doma |
| 053 | Buitre leonado | Aves | sí | sí | sí | sí | sí | automática | De 5.630 a 1.472 triángulos. Se doma |
| 054 | Quebrantahuesos | Aves | sí | sí | sí | sí | sí | automática | De 5.724 a 1.520 triángulos. Se doma |
| 055 | Halcón peregrino | Aves | sí | sí | sí | sí | sí | automática | De 5.628 a 1.472 triángulos. Se doma |
| 056 | Halcón sacre | Aves | sí | sí | sí | sí | sí | automática | De 5.628 a 1.472 triángulos. Se doma |
| 057 | Búho real | Aves | sí | sí | sí | sí | sí | automática | De 8.528 a 2.192 triángulos. Se doma |
| 058 | Lechuza común | Aves | sí | sí | sí | sí | sí | automática | De 8.080 a 2.032 triángulos. Se doma |
| 059 | Cuervo grande | Aves | sí | sí | sí | sí | sí | automática | De 5.646 a 1.504 triángulos. Se doma |
| 060 | Corneja negra | Aves | sí | sí | sí | sí | sí | automática | De 5.550 a 1.456 triángulos. Se doma |
| 061 | Urraca común | Aves | sí | sí | sí | sí | sí | automática | De 5.550 a 1.456 triángulos. Se doma |
| 062 | Arrendajo euroasiático | Aves | sí | sí | sí | sí | sí | automática | De 5.550 a 1.458 triángulos. Se doma |
| 063 | Cigüeña blanca | Aves | sí | sí | sí | sí | sí | automática | De 5.580 a 1.272 triángulos. Se doma |
| 064 | Grulla común | Aves | sí | sí | sí | sí | sí | automática | De 5.704 a 1.352 triángulos. Se doma |
| 065 | Garza real | Aves | sí | sí | sí | sí | sí | automática | De 5.710 a 1.338 triángulos. Se doma |
| 066 | Flamenco común | Aves | sí | sí | sí | sí | sí | automática | De 5.596 a 1.344 triángulos. Se doma |
| 067 | Pelícano común | Aves | sí | sí | sí | sí | sí | automática | De 5.756 a 1.396 triángulos. Se doma |
| 068 | Cormorán grande | Aves | sí | sí | sí | sí | sí | automática | De 5.608 a 1.328 triángulos. Se doma |
| 069 | Albatros viajero | Aves | sí | sí | sí | sí | sí | automática | De 5.608 a 1.330 triángulos. Se doma |
| 070 | Gaviota patiamarilla | Aves | sí | sí | sí | sí | sí | automática | De 5.610 a 1.328 triángulos. Se doma |
| 071 | Frailecillo atlántico | Aves | sí | sí | sí | sí | sí | automática | De 5.516 a 1.326 triángulos. Se doma |
| 072 | Pingüino emperador | Aves | sí | sí | sí | sí | sí | automática | De 3.198 a 904 triángulos. Se doma |
| 073 | Avestruz | Aves | sí | sí | sí | sí | sí | automática | De 5.946 a 1.326 triángulos. Se doma y se monta |
| 074 | Emú | Aves | sí | sí | sí | sí | sí | automática | De 5.686 a 1.298 triángulos. Se doma y se monta |
| 075 | Casuario | Aves | sí | sí | sí | sí | sí | automática | De 5.960 a 1.428 triángulos. Se doma |
| 076 | Pavo real | Aves | sí | sí | sí | sí | sí | automática | De 7.390 a 1.762 triángulos. Se doma |
| 077 | Faisán común | Aves | sí | sí | sí | sí | sí | automática | De 5.626 a 1.474 triángulos. Se doma |
| 078 | Urogallo común | Aves | sí | sí | sí | sí | sí | automática | De 5.880 a 1.554 triángulos. Se doma |
| 079 | Pavo salvaje | Aves | sí | sí | sí | sí | sí | automática | De 5.876 a 1.596 triángulos. Se doma |
| 080 | Ganso común | Aves | sí | sí | sí | sí | sí | automática | De 5.608 a 1.328 triángulos. Se doma |
| 081 | Ánade real | Aves | sí | sí | sí | sí | sí | automática | De 5.608 a 1.328 triángulos. Se doma |
| 082 | Cisne vulgar | Aves | sí | sí | sí | sí | sí | automática | De 5.884 a 1.438 triángulos. Se doma |
| 083 | Martín pescador | Aves | sí | sí | sí | sí | sí | automática | De 5.048 a 1.364 triángulos. Se doma |
| 084 | Tucán toco | Aves | sí | sí | sí | sí | sí | automática | De 5.368 a 1.246 triángulos. Se doma |
| 085 | Guacamayo azulamarillo | Aves | sí | sí | sí | sí | sí | automática | De 5.212 a 1.190 triángulos. Se doma |
| 086 | Loro gris africano | Aves | sí | sí | sí | sí | sí | automática | De 5.132 a 1.172 triángulos. Se doma |
| 087 | Colibrí garganta rubí | Aves | sí | sí | sí | sí | sí | automática | De 5.048 a 1.366 triángulos. Se doma |
| 088 | Golondrina común | Aves | sí | sí | sí | sí | sí | automática | De 5.126 a 1.364 triángulos. Se doma |
| 089 | vencejo común | Aves | sí | sí | sí | sí | sí | automática | De 5.050 a 1.366 triángulos. Se doma |
| 090 | Pájaro carpintero | Aves | sí | sí | sí | sí | sí | automática | De 5.130 a 1.172 triángulos. Se doma |
| 091 | Dragón de Komodo | Reptiles | sí | sí | sí | sí | sí | automática | De 4.326 a 980 triángulos. Se doma |
| 092 | Cocodrilo del Nilo | Reptiles | sí | sí | sí | sí | sí | automática | De 4.152 a 1.036 triángulos. Se doma y se monta |
| 093 | Cocodrilo marino | Reptiles | sí | sí | sí | sí | sí | automática | De 7.234 a 1.842 triángulos. Se doma y se monta |
| 094 | Aligátor americano | Reptiles | sí | sí | sí | sí | sí | automática | De 7.228 a 1.844 triángulos. Se doma y se monta |
| 095 | Caimán de anteojos | Reptiles | sí | sí | sí | sí | sí | automática | De 7.232 a 1.842 triángulos. Se doma |
| 096 | Tortuga laúd | Reptiles | sí | sí | sí | sí | sí | automática | De 3.852 a 1.012 triángulos. Se doma |
| 097 | Tortuga boba | Reptiles | sí | sí | sí | sí | sí | automática | De 3.850 a 1.012 triángulos. Se doma |
| 098 | Tortuga mediterránea | Reptiles | sí | sí | sí | sí | sí | automática | De 3.046 a 662 triángulos. Se doma |
| 099 | Iguana verde | Reptiles | sí | sí | sí | sí | sí | automática | De 4.888 a 1.544 triángulos. Se doma |
| 100 | Iguana marina | Reptiles | sí | sí | sí | sí | sí | automática | De 4.482 a 1.218 triángulos. Se doma |
| 101 | Camaleón pantera | Reptiles | sí | sí | sí | sí | sí | automática | De 4.418 a 1.458 triángulos. Se doma |
| 102 | Camaleón común | Reptiles | sí | sí | sí | sí | sí | automática | De 4.418 a 1.458 triángulos. Se doma |
| 103 | Gecko leopardo | Reptiles | sí | sí | sí | sí | sí | automática | De 3.358 a 748 triángulos. Se doma |
| 104 | Gecko tokay | Reptiles | sí | sí | sí | sí | sí | automática | De 3.356 a 748 triángulos. Se doma |
| 105 | Varano del Nilo | Reptiles | sí | sí | sí | sí | sí | automática | De 3.826 a 880 triángulos. Se doma |
| 106 | Varano acuático asiático | Reptiles | sí | sí | sí | sí | sí | automática | De 3.822 a 880 triángulos. Se doma |
| 107 | Boa constrictora | Reptiles | sí | sí | sí | sí | sí | automática | De 1.520 a 412 triángulos. Se doma |
| 108 | Pitón reticulada | Reptiles | sí | sí | sí | sí | sí | automática | De 1.520 a 412 triángulos. Se doma |
| 109 | Pitón bola | Reptiles | sí | sí | sí | sí | sí | automática | De 1.520 a 412 triángulos. Se doma |
| 110 | Anaconda verde | Reptiles | sí | sí | sí | sí | sí | automática | De 1.520 a 412 triángulos. Se doma |
| 111 | Cobra real | Reptiles | sí | sí | sí | sí | sí | automática | De 1.880 a 500 triángulos. Se doma |
| 112 | Víbora hocicuda | Reptiles | sí | sí | sí | sí | sí | automática | De 1.598 a 490 triángulos. No se doma |
| 113 | Cascabel diamantino | Reptiles | sí | sí | sí | sí | sí | automática | De 1.820 a 568 triángulos. No se doma |
| 114 | Mamba negra | Reptiles | sí | sí | sí | sí | sí | automática | De 1.520 a 436 triángulos. No se doma |
| 115 | Serpiente coral | Reptiles | sí | sí | sí | sí | sí | automática | De 1.520 a 436 triángulos. No se doma |
| 116 | Serpiente látigo | Reptiles | sí | sí | sí | sí | sí | automática | De 1.472 a 388 triángulos. Se doma |
| 117 | Lagarto ocelado | Reptiles | sí | sí | sí | sí | sí | automática | De 3.970 a 1.022 triángulos. Se doma |
| 118 | Tuatara | Reptiles | sí | sí | sí | sí | sí | automática | De 4.084 a 1.080 triángulos. Se doma |
| 119 | Tortuga mordedora | Reptiles | sí | sí | sí | sí | sí | automática | De 3.246 a 836 triángulos. Se doma |
| 120 | Serpiente marina de bandas | Reptiles | sí | sí | sí | sí | sí | automática | De 1.584 a 500 triángulos. No se doma. Muda |
| 121 | Ajolote | Anfibios | sí | sí | sí | sí | sí | automática | De 3.100 a 834 triángulos. Se doma. Muda |
| 122 | Rana toro | Anfibios | sí | sí | sí | sí | sí | automática | De 2.656 a 930 triángulos. Se doma |
| 123 | Rana arborícola de ojos rojos | Anfibios | sí | sí | sí | sí | sí | automática | De 2.500 a 788 triángulos. Se doma |
| 124 | Rana dardo dorada | Anfibios | sí | sí | sí | sí | sí | automática | De 2.500 a 788 triángulos. No se doma |
| 125 | Rana común | Anfibios | sí | sí | sí | sí | sí | automática | De 2.532 a 802 triángulos. Se doma |
| 126 | Rana bermeja | Anfibios | sí | sí | sí | sí | sí | automática | De 2.530 a 804 triángulos. Se doma |
| 127 | Sapo común | Anfibios | sí | sí | sí | sí | sí | automática | De 6.806 a 2.280 triángulos. Se doma |
| 128 | Sapo corredor | Anfibios | sí | sí | sí | sí | sí | automática | De 6.088 a 2.100 triángulos. Se doma |
| 129 | Salamandra común | Anfibios | sí | sí | sí | sí | sí | automática | De 2.776 a 728 triángulos. Se doma. Muda |
| 130 | Salamandra gigante china | Anfibios | sí | sí | sí | sí | sí | automática | De 2.770 a 724 triángulos. Se doma. Muda |
| 131 | Salamandra tigre | Anfibios | sí | sí | sí | sí | sí | automática | De 2.774 a 728 triángulos. Se doma. Muda |
| 132 | Tritón crestado | Anfibios | sí | sí | sí | sí | sí | automática | De 3.054 a 776 triángulos. Se doma. Muda |
| 133 | Tritón alpino | Anfibios | sí | sí | sí | sí | sí | automática | De 2.888 a 752 triángulos. Se doma. Muda |
| 134 | Cecilia anillada | Anfibios | sí | sí | sí | sí | sí | automática | De 1.424 a 388 triángulos. No se doma. Muda |
| 135 | Rana goliat | Anfibios | sí | sí | sí | sí | sí | automática | De 2.526 a 804 triángulos. Se doma |
| 136 | Trucha común | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.596 a 484 triángulos. No se doma. Muda |
| 137 | Salmón atlántico | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.598 a 484 triángulos. No se doma. Muda |
| 138 | Carpa común | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.584 a 516 triángulos. Se doma. Muda |
| 139 | Lucio europeo | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 3.472 a 810 triángulos. No se doma. Muda |
| 140 | Siluro europeo | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.750 a 578 triángulos. Se doma. Muda |
| 141 | Perca europea | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.590 a 482 triángulos. No se doma. Muda |
| 142 | Esturión común | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 3.660 a 992 triángulos. Se doma. Muda |
| 143 | Piraña roja | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 3.160 a 756 triángulos. No se doma. Muda |
| 144 | Arapaima | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.502 a 470 triángulos. Se doma. Muda |
| 145 | Anguila europea | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.144 a 420 triángulos. No se doma. Muda |
| 146 | Bagre eléctrico | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.688 a 566 triángulos. No se doma |
| 147 | Pez gato caminante | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.898 a 636 triángulos. No se doma. Muda |
| 148 | Pez disco | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.552 a 484 triángulos. No se doma. Muda |
| 149 | Pez ángel | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.530 a 476 triángulos. No se doma. Muda |
| 150 | Pez payaso | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.518 a 476 triángulos. No se doma. Muda |
| 151 | Pez cirujano azul | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.558 a 482 triángulos. No se doma. Muda |
| 152 | Pez león | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 3.894 a 868 triángulos. No se doma. Muda |
| 153 | Pez globo | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 7.480 a 2.200 triángulos. No se doma. Muda |
| 154 | Pez piedra | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 6.514 a 1.870 triángulos. No se doma. Muda |
| 155 | Pez espada | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.532 a 506 triángulos. No se doma. Muda |
| 156 | Atún rojo | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.694 a 590 triángulos. No se doma. Muda |
| 157 | Marlín azul | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.568 a 514 triángulos. No se doma. Muda |
| 158 | Pez vela | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.622 a 522 triángulos. No se doma. Muda |
| 159 | Barracuda | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 3.574 a 870 triángulos. No se doma. Muda |
| 160 | Mero gigante | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.532 a 476 triángulos. No se doma. Muda |
| 161 | Morena mediterránea | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.612 a 680 triángulos. No se doma. Muda |
| 162 | Tiburón blanco | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 4.614 a 1.414 triángulos. No se doma. Muda |
| 163 | Tiburón martillo | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 4.642 a 1.586 triángulos. No se doma. Muda |
| 164 | Tiburón tigre | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 4.614 a 1.412 triángulos. No se doma. Muda |
| 165 | Raya manta | Peces de agua dulce y salada | sí | sí | sí | sí | sí | automática | De 2.438 a 592 triángulos. Se doma. Muda |
| 166 | Ballena azul | Animales marinos | sí | sí | sí | sí | sí | automática | De 2.888 a 708 triángulos. No se doma |
| 167 | Ballena jorobada | Animales marinos | sí | sí | sí | sí | sí | automática | De 5.696 a 1.608 triángulos. No se doma |
| 168 | Cachalote | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.400 a 898 triángulos. No se doma |
| 169 | Orca | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.782 a 1.090 triángulos. Se doma y se monta |
| 170 | Delfín mular | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.406 a 900 triángulos. Se doma y se monta |
| 171 | Marsopa común | Animales marinos | sí | sí | sí | sí | sí | automática | De 2.886 a 706 triángulos. Se doma |
| 172 | Narval | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.042 a 724 triángulos. Se doma |
| 173 | Beluga | Animales marinos | sí | sí | sí | sí | sí | automática | De 2.820 a 676 triángulos. Se doma |
| 174 | Foca común | Animales marinos | sí | sí | sí | sí | sí | automática | De 2.810 a 646 triángulos. Se doma |
| 175 | León marino de California | Animales marinos | sí | sí | sí | sí | sí | automática | De 2.860 a 694 triángulos. Se doma |
| 176 | Morsa | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.284 a 876 triángulos. Se doma |
| 177 | Manatí del Caribe | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.052 a 778 triángulos. Se doma |
| 178 | Dugongo | Animales marinos | sí | sí | sí | sí | sí | automática | De 2.958 a 722 triángulos. Se doma |
| 179 | Tortuga verde | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.850 a 1.010 triángulos. Se doma |
| 180 | Pulpo común | Animales marinos | sí | sí | sí | sí | sí | automática | De 5.146 a 1.346 triángulos. Se doma. Muda |
| 181 | Pulpo gigante del Pacífico | Animales marinos | sí | sí | sí | sí | sí | automática | De 5.146 a 1.346 triángulos. Se doma. Muda |
| 182 | Calamar gigante | Animales marinos | sí | sí | sí | sí | sí | automática | De 4.160 a 1.126 triángulos. No se doma. Muda |
| 183 | Sepia común | Animales marinos | sí | sí | sí | sí | sí | automática | De 4.154 a 1.126 triángulos. Se doma. Muda |
| 184 | Medusa luna | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.008 a 1.434 triángulos. No se doma. Muda |
| 185 | Medusa melena de león | Animales marinos | sí | sí | sí | sí | sí | automática | De 3.584 a 1.650 triángulos. No se doma. Muda |
| 186 | Mariposa monarca | Insectos | sí | sí | sí | sí | sí | automática | De 3.600 a 734 triángulos. No se doma. Muda |
| 187 | Mariposa macaón | Insectos | sí | sí | sí | sí | sí | automática | De 3.600 a 734 triángulos. No se doma. Muda |
| 188 | Polilla atlas | Insectos | sí | sí | sí | sí | sí | automática | De 3.600 a 734 triángulos. No se doma. Muda |
| 189 | Abeja melífera | Insectos | sí | sí | sí | sí | sí | automática | De 4.212 a 882 triángulos. No se doma |
| 190 | Abejorro terrestre | Insectos | sí | sí | sí | sí | sí | automática | De 4.204 a 880 triángulos. No se doma |
| 191 | Avispa común | Insectos | sí | sí | sí | sí | sí | automática | De 4.218 a 886 triángulos. No se doma |
| 192 | Avispón europeo | Insectos | sí | sí | sí | sí | sí | automática | De 4.214 a 882 triángulos. No se doma |
| 193 | Hormiga roja | Insectos | sí | sí | sí | sí | sí | automática | De 2.526 a 708 triángulos. No se doma. Muda |
| 194 | Hormiga cortadora de hojas | Insectos | sí | sí | sí | sí | sí | automática | De 3.260 a 1.058 triángulos. No se doma. Muda |
| 195 | Termita subterránea | Insectos | sí | sí | sí | sí | sí | automática | De 2.340 a 634 triángulos. No se doma. Muda |
| 196 | Escarabajo rinoceronte | Insectos | sí | sí | sí | sí | sí | automática | De 3.848 a 886 triángulos. Se doma |
| 197 | Escarabajo ciervo volante | Insectos | sí | sí | sí | sí | sí | automática | De 4.040 a 1.046 triángulos. Se doma |
| 198 | Escarabajo pelotero | Insectos | sí | sí | sí | sí | sí | automática | De 4.004 a 1.054 triángulos. No se doma. Muda |
| 199 | Mariquita de siete puntos | Insectos | sí | sí | sí | sí | sí | automática | De 3.558 a 806 triángulos. No se doma. Muda |
| 200 | Libélula emperador | Insectos | sí | sí | sí | sí | sí | automática | De 3.882 a 782 triángulos. No se doma |
| 201 | Mantis religiosa | Insectos | sí | sí | sí | sí | sí | automática | De 3.430 a 824 triángulos. Se doma. Muda |
| 202 | Saltamontes verde | Insectos | sí | sí | sí | sí | sí | automática | De 3.344 a 746 triángulos. No se doma |
| 203 | Grillo común | Insectos | sí | sí | sí | sí | sí | automática | De 3.336 a 746 triángulos. No se doma |
| 204 | Cigarra | Insectos | sí | sí | sí | sí | sí | automática | De 3.208 a 744 triángulos. No se doma |
| 205 | Insecto palo | Insectos | sí | sí | sí | sí | sí | automática | De 2.058 a 542 triángulos. No se doma. Muda |
| 206 | Insecto hoja | Insectos | sí | sí | sí | sí | sí | automática | De 2.772 a 1.358 triángulos. No se doma. Muda |
| 207 | Mosquito común | Insectos | sí | sí | sí | sí | sí | automática | De 3.368 a 778 triángulos. No se doma |
| 208 | Tábano bovino | Insectos | sí | sí | sí | sí | sí | automática | De 3.216 a 748 triángulos. No se doma |
| 209 | Mosca verde | Insectos | sí | sí | sí | sí | sí | automática | De 3.220 a 748 triángulos. No se doma |
| 210 | Cucaracha silbadora | Insectos | sí | sí | sí | sí | sí | automática | De 2.610 a 694 triángulos. Se doma |
| 211 | Tarántula goliat | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.848 a 1.148 triángulos. Se doma |
| 212 | Araña lobo | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.656 a 1.104 triángulos. No se doma. Muda |
| 213 | Viuda negra | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.700 a 1.150 triángulos. No se doma. Muda |
| 214 | Araña de jardín | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.652 a 1.104 triángulos. No se doma. Muda |
| 215 | Escorpión emperador | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.358 a 1.164 triángulos. Se doma |
| 216 | Escorpión amarillo | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.358 a 1.162 triángulos. No se doma |
| 217 | Garrapata común | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 1.814 a 464 triángulos. No se doma. Muda |
| 218 | Cangrejo rojo | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.046 a 968 triángulos. No se doma |
| 219 | Cangrejo ermitaño | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.434 a 1.078 triángulos. Se doma |
| 220 | Cangrejo araña japonés | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 5.932 a 1.932 triángulos. No se doma. Muda |
| 221 | Langosta europea | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 5.276 a 1.586 triángulos. No se doma. Muda |
| 222 | Bogavante americano | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.780 a 1.194 triángulos. No se doma |
| 223 | Camarón mantis | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.356 a 1.048 triángulos. No se doma. Muda |
| 224 | Gamba común | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.072 a 868 triángulos. No se doma. Muda |
| 225 | Cangrejo violinista | Arácnidos y crustáceos | sí | sí | sí | sí | sí | automática | De 3.046 a 972 triángulos. No se doma |
| 226 | Tyrannosaurus rex | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 7.008 a 2.168 triángulos. Se doma y se monta |
| 227 | Velociraptor mongoliensis | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 8.946 a 2.822 triángulos. Se doma |
| 228 | Triceratops horridus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.826 a 1.318 triángulos. Se doma y se monta |
| 229 | Stegosaurus stenops | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.868 a 1.494 triángulos. Se doma y se monta |
| 230 | Brachiosaurus altithorax | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.750 a 1.360 triángulos. Se doma y se monta |
| 231 | Apatosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.836 a 1.406 triángulos. Se doma y se monta |
| 232 | Diplodocus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 6.190 a 1.578 triángulos. Se doma y se monta |
| 233 | Ankylosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 7.498 a 1.904 triángulos. Se doma y se monta |
| 234 | Spinosaurus aegyptiacus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 7.558 a 1.960 triángulos. Se doma y se monta |
| 235 | Allosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.598 a 1.710 triángulos. Se doma y se monta |
| 236 | Deinonychus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 8.944 a 2.820 triángulos. Se doma y se monta |
| 237 | Carnotaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 6.172 a 2.018 triángulos. Se doma y se monta |
| 238 | Parasaurolophus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.408 a 1.374 triángulos. Se doma y se monta |
| 239 | Pachycephalosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.782 a 1.472 triángulos. Se doma y se monta |
| 240 | Iguanodon | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.368 a 1.400 triángulos. Se doma y se monta |
| 241 | Gallimimus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 7.474 a 2.438 triángulos. Se doma y se monta |
| 242 | Therizinosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 11.702 a 3.438 triángulos. Se doma y se monta |
| 243 | Mosasaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.490 a 1.180 triángulos. No se doma |
| 244 | Plesiosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 3.798 a 1.114 triángulos. Se doma y se monta |
| 245 | Pteranodon | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.026 a 1.352 triángulos. Se doma y se monta |
| 246 | Quetzalcoatlus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.062 a 1.362 triángulos. Se doma y se monta |
| 247 | Dimetrodon | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 6.032 a 1.428 triángulos. Se doma y se monta |
| 248 | Megalodon | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.606 a 1.414 triángulos. No se doma |
| 249 | Smilodon | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 3.844 a 840 triángulos. Se doma y se monta |
| 250 | Mamut lanudo | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.018 a 934 triángulos. Se doma y se monta |
| 251 | Rinoceronte lanudo | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.218 a 838 triángulos. Se doma y se monta |
| 252 | Megatherium | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 4.486 a 1.142 triángulos. Se doma y se monta |
| 253 | Doedicurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 5.990 a 1.476 triángulos. Se doma y se monta |
| 254 | Arthropleura | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 3.984 a 1.516 triángulos. Se doma |
| 255 | Titanoboa | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 2.328 a 460 triángulos. Se doma |
| 256 | Elasmosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 3.812 a 1.116 triángulos. Se doma y se monta |
| 257 | Sarcosuchus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 7.522 a 1.844 triángulos. Se doma y se monta |
| 258 | Giganotosaurus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 6.400 a 1.834 triángulos. Se doma y se monta |
| 259 | Compsognathus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 3.774 a 1.362 triángulos. Se doma |
| 260 | Dunkleosteus | Dinosaurios y fauna prehistórica | sí | sí | sí | sí | sí | automática | De 3.318 a 734 triángulos. No se doma. Muda |
| 261 | Grifo | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 15.140 a 4.282 triángulos. Se doma y se monta |
| 262 | Hipogrifo | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 13.930 a 3.866 triángulos. Se doma y se monta |
| 263 | Fénix | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 7.270 a 2.096 triángulos. Se doma |
| 264 | Unicornio | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 6.788 a 1.558 triángulos. Se doma y se monta |
| 265 | Pegaso | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 10.796 a 2.480 triángulos. Se doma y se monta |
| 266 | Quimera | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 5.908 a 1.592 triángulos. No se doma |
| 267 | Mantícora | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 17.888 a 3.934 triángulos. No se doma |
| 268 | Basilisco | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 6.540 a 1.852 triángulos. No se doma |
| 269 | Hidra | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 10.232 a 4.424 triángulos. No se doma |
| 270 | Cerbero | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 8.152 a 2.504 triángulos. Se doma y se monta |
| 271 | Minotauro | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 6.760 a 1.902 triángulos. No se doma |
| 272 | Sátiro | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 14.214 a 3.178 triángulos. No se doma |
| 273 | Fauno | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 11.478 a 2.446 triángulos. No se doma |
| 274 | Centauro | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 14.610 a 2.928 triángulos. No se doma |
| 275 | Esfinge | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 13.488 a 2.986 triángulos. No se doma |
| 276 | Harpía | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 16.780 a 4.152 triángulos. No se doma |
| 277 | Sirena | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 13.762 a 2.680 triángulos. No se doma |
| 278 | Tritón | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 14.684 a 3.088 triángulos. No se doma |
| 279 | Kraken | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 6.488 a 1.774 triángulos. No se doma |
| 280 | Leviatán | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 7.356 a 2.488 triángulos. No se doma |
| 281 | Yeti | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 5.040 a 1.280 triángulos. No se doma |
| 282 | Troll de montaña | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 12.270 a 3.654 triángulos. No se doma |
| 283 | Gigante de piedra | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 13.042 a 3.884 triángulos. No se doma |
| 284 | Gólem de barro | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 4.486 a 1.368 triángulos. No se doma |
| 285 | Gólem de hierro | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 7.316 a 2.034 triángulos. No se doma |
| 286 | Hombre lobo | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 9.516 a 2.672 triángulos. No se doma |
| 287 | Vampiro bestial | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 11.646 a 3.306 triángulos. No se doma |
| 288 | Kitsune | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 6.184 a 1.460 triángulos. Se doma |
| 289 | Naga | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 6.534 a 1.114 triángulos. No se doma |
| 290 | Roc | Criaturas mitológicas | sí | sí | sí | sí | sí | automática | De 9.354 a 2.786 triángulos. Se doma y se monta |
| 291 | Dragón ígneo escarlata | Dragones | sí | sí | sí | sí | sí | manual | Linaje «fraguon». Se vincula, no se doma |
| 292 | Dragón de escarcha | Dragones | sí | sí | sí | sí | sí | manual | Linaje «nival». Se vincula, no se doma |
| 293 | Dragón tormenta | Dragones | sí | sí | sí | sí | sí | manual | Linaje «tronal». Se vincula, no se doma |
| 294 | Dragón de roca | Dragones | sí | sí | sí | sí | sí | manual | Linaje «cantilero». Se vincula, no se doma |
| 295 | Dragón abisal | Dragones | sí | sí | sí | sí | sí | manual | Linaje «hondal». Se vincula, no se doma |
| 296 | Dragón del bosque | Dragones | sí | sí | sí | sí | sí | manual | Linaje «frondal». Se vincula, no se doma |
| 297 | Dragón de ceniza | Dragones | sí | sí | sí | sí | sí | manual | Linaje «cenizal». Se vincula, no se doma |
| 298 | Dragón cristalino | Dragones | sí | sí | sí | sí | sí | manual | Linaje «prismal». Se vincula, no se doma |
| 299 | Dragón venenoso | Dragones | sí | sí | sí | sí | sí | manual | Linaje «ponzal». Se vincula, no se doma |
| 300 | Dragón solar | Dragones | sí | sí | sí | sí | sí | manual | Linaje «solano». Se vincula, no se doma |
| 301 | Dragón lunar | Dragones | sí | sí | sí | sí | sí | manual | Linaje «lunero». Se vincula, no se doma |
| 302 | Dragón de pantano | Dragones | sí | sí | sí | sí | sí | manual | Linaje «cienal». Se vincula, no se doma |
| 303 | Dragón marino | Dragones | sí | sí | sí | sí | sí | manual | Linaje «marejo». Se vincula, no se doma |
| 304 | Dragón planeador | Dragones | sí | sí | sí | sí | sí | manual | Linaje «velo». Se vincula, no se doma |
| 305 | Dragón acorazado | Dragones | sí | sí | sí | sí | sí | manual | Linaje «broquel». Se vincula, no se doma |
| 306 | Dragón bicéfalo | Dragones | sí | sí | sí | sí | sí | manual | Linaje «gemelar». Se vincula, no se doma |
| 307 | Dragón de magma | Dragones | sí | sí | sí | sí | sí | manual | Linaje «caldero». Se vincula, no se doma |
| 308 | Dragón espectral | Dragones | sí | sí | sí | sí | sí | manual | Linaje «fatuo». Se vincula, no se doma |
| 309 | Dragón eléctrico | Dragones | sí | sí | sí | sí | sí | manual | Linaje «chispero». Se vincula, no se doma |
| 310 | Dragón de arena | Dragones | sí | sí | sí | sí | sí | manual | Linaje «dunar». Se vincula, no se doma |
| 311 | Dragón de las nieves | Dragones | sí | sí | sí | sí | sí | manual | Linaje «ventisco». Se vincula, no se doma |
| 312 | Dragón de obsidiana | Dragones | sí | sí | sí | sí | sí | manual | Linaje «azabache». Se vincula, no se doma |
| 313 | Dragón emplumado | Dragones | sí | sí | sí | sí | sí | manual | Linaje «penacho». Se vincula, no se doma |
| 314 | Dragón serpentino | Dragones | sí | sí | sí | sí | sí | manual | Linaje «meandro». Se vincula, no se doma |
| 315 | Dragón cavernario | Dragones | sí | sí | sí | sí | sí | manual | Linaje «grutero». Se vincula, no se doma |
| 316 | Dragón de coral | Dragones | sí | sí | sí | sí | sí | manual | Linaje «coralino». Se vincula, no se doma |
| 317 | Dragón de niebla | Dragones | sí | sí | sí | sí | sí | manual | Linaje «brumal». Se vincula, no se doma |
| 318 | Dragón ancestral | Dragones | sí | sí | sí | sí | sí | manual | Linaje «arcano». Se vincula, no se doma |
| 319 | Dragón pequeño de compañía | Dragones | sí | sí | sí | sí | sí | automática | De 6.074 a 1.580 triángulos. Se doma |
| 320 | Dragón colosal | Dragones | sí | sí | sí | sí | sí | manual | Linaje «cordal». Se vincula, no se doma |
| 321 | Ciervo de cristal | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 5.092 a 1.124 triángulos. Se doma y se monta |
| 322 | Lobo de bruma | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 8.740 a 1.514 triángulos. Se doma y se monta |
| 323 | Oso musgoso | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 14.304 a 3.210 triángulos. Se doma y se monta |
| 324 | Felino de espinas | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 10.014 a 2.914 triángulos. Se doma |
| 325 | Jabalí acorazado | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.072 a 1.947 triángulos. Se doma y se monta |
| 326 | Cabra de risco luminosa | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 9.312 a 1.914 triángulos. Se doma |
| 327 | Ave cuchilla | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.786 a 2.210 triángulos. No se doma |
| 328 | Búho de ojos ámbar | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 11.486 a 3.200 triángulos. Se doma |
| 329 | Cuervo de ceniza | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.814 a 1.762 triángulos. Se doma |
| 330 | Serpiente de raíces | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.452 a 1.420 triángulos. No se doma |
| 331 | Rana luminiscente | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 5.560 a 1.610 triángulos. Se doma |
| 332 | Sapo de pantano tóxico | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 10.386 a 3.646 triángulos. No se doma |
| 333 | Tortuga fortaleza | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.698 a 2.000 triángulos. Se doma y se monta |
| 334 | Lagarto de obsidiana | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.667 a 1.656 triángulos. Se doma |
| 335 | Anguila relámpago | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 5.094 a 1.574 triángulos. No se doma |
| 336 | Pez farol abisal | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 5.520 a 1.694 triángulos. No se doma |
| 337 | Tiburón de arrecife negro | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 10.640 a 2.132 triángulos. No se doma |
| 338 | Ballena de cristal | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 7.326 a 1.664 triángulos. Se doma y se monta |
| 339 | Medusa de luz azul | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 5.728 a 2.240 triángulos. No se doma |
| 340 | Cangrejo volcánico | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 4.132 a 1.314 triángulos. Se doma |
| 341 | Escarabajo de hierro | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 4.456 a 1.334 triángulos. Se doma |
| 342 | Mariposa espectral | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 3.840 a 902 triángulos. No se doma |
| 343 | Avispa de cristal | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 4.393 a 1.000 triángulos. No se doma |
| 344 | Araña de seda negra | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.004 a 1.612 triángulos. No se doma |
| 345 | Escorpión de dunas | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 4.114 a 1.502 triángulos. No se doma |
| 346 | Raptor de ceniza | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 9.656 a 3.002 triángulos. Se doma y se monta |
| 347 | Coloso cornudo | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 9.250 a 1.896 triángulos. Se doma y se monta |
| 348 | Bestia de seis patas | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 5.292 a 1.384 triángulos. Se doma y se monta |
| 349 | Acechador subterráneo | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 6.278 a 2.294 triángulos. No se doma |
| 350 | Devorador de raíces | Criaturas originales y bestias mágicas | sí | sí | sí | sí | sí | automática | De 8.622 a 2.118 triángulos. Se doma y se monta |
