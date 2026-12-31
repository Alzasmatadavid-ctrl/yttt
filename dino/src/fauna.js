import { DIM } from './medidas.js';

/* Bestiario: una línea por especie, con los datos de su ficha del dossier (EMP-FAU-nnn).
   clave|ficha|nombre|medio|carácter|dieta|horario|regiones|comidas para confiar (0 = no se domestica)|grupo|velocidad m/s|marcas|rasgo
   medio: g tierra · n orilla y agua · a aire · p aves de agua · e tierra y vuelo · w agua · k fondo · b bicho que anda · v bicho que vuela
   carácter: s huidiza · g se defiende · h caza · t territorial · c tranquila
   dieta: h plantas · c carne · f peces · o de todo · i insectos · n néctar · d restos · p plancton · x nada
   horario: d día · n noche · c crepúsculo
   regiones: l laderas · b bosque · s selva · a sabana · d desierto · p pantano · n nieve · v volcán · c costa · r río o lago · m mar (con su peso)
   marcas: R se monta · F vuela con jinete · X cima de la cadena · B enorme · V veneno · K trepa · P rapaz · S banco · M migra · H hiberna · Q prehistórico · Z mítico */
const DATA = `
zorro_rojo|002|Zorro rojo|g|s|o|c|b3l2a1|3|1-2|13||Salta en vertical para caer sobre los ratones que oye bajo la hierba.
zorro_artico|003|Zorro ártico|g|s|o|d|n3|3|1-2|12||Su pelo cubre hasta las almohadillas de las patas.
lince_iberico|004|Lince ibérico|g|s|c|c|l1b1|5|1-1|15||Casi todo lo que come son conejos.
lince_boreal|005|Lince boreal|g|s|c|c|b1n1|5|1-1|15||Sus patas anchas funcionan como raquetas de nieve.
leopardo|006|Leopardo|g|h|c|n|a1s1|7|1-1|16||Sube sus presas a los árboles para que no se las quiten.
leon|007|León|g|h|c|c|a2|8|2-5|16|XR|Es el único gran felino que vive en manada.
tigre|008|Tigre|g|h|c|c|s1p1|8|1-1|16|XR|Nada bien y se refresca en el agua en las horas de calor.
puma|010|Puma|g|h|c|c|l1d1|6|1-1|16||No ruge: maúlla, silba y ronronea.
oso_polar|012|Oso polar|n|t|c|d|n1|9|1-2|11|XRM|Puede oler una foca bajo el hielo.
oso_negro|013|Oso negro|g|t|o|d|b1|6|1-2|12|H|Trepa a los árboles para huir y para comer.
hiena_manchada|014|Hiena manchada|g|h|c|n|a2|6|3-6|15||Las hembras mandan en el clan.
licaon|015|Licaón|g|h|c|c|a1|7|4-7|17||La manada vota con estornudos si sale a cazar.
tejon|016|Tejón europeo|g|t|o|n|b2l1|4|1-2|7|H|Hereda la madriguera de sus abuelos y la amplía.
gloton|017|Glotón|g|t|c|c|n1b1|6|1-1|11||Planta cara a un oso por un cadáver.
nutria|018|Nutria europea|n|s|f|c|p1b1l1|3|1-3|7||Cierra los oídos y la nariz al bucear.
castor|019|Castor|n|s|h|n|b1p1|3|2-4|5||Sus incisivos son naranjas porque llevan hierro.
gamo|022|Gamo|g|s|h|c|b2l1|3|3-7|15||El macho tiene la cuerna aplanada como una pala.
corzo|023|Corzo|g|s|h|c|b2l2|3|1-2|15||Ladra como un perro cuando se asusta.
alce|024|Alce|g|g|h|c|n1b1p1|6|1-2|13|R|El mayor de los ciervos; bucea para comer plantas.
reno|025|Reno|g|s|h|d|n3|3|4-8|14|RM|También las hembras llevan cuerna.
bisonte|026|Bisonte europeo|g|g|h|d|b1a1|6|3-6|13|R|El mayor animal terrestre de Europa.
burro_salvaje|029|Burro salvaje|g|c|h|d|d2a1|2|2-4|14|R|Aguanta días con muy poca agua.
ibice|031|Íbice alpino|g|s|h|d|l2n1|3|2-5|11|K|Sube paredes casi verticales para lamer sales.
muflon|032|Muflón|g|s|h|d|l2v1|3|3-6|12|K|Los machos chocan los cuernos para decidir quién manda.
camello_bactriano|033|Camello bactriano|g|c|h|d|d2n1|3|2-5|13|R|Dos jorobas de grasa, no de agua.
llama|035|Llama|g|c|h|d|l1n1|2|2-5|12|R|Escupe a quien no respeta su sitio.
alpaca|036|Alpaca|g|c|h|d|l1n1|2|3-6|10||Su lana es una de las más finas que existen.
elefante_africano|037|Elefante africano|g|g|h|d|a1|10|3-6|10|RB|Se comunica con sonidos que el oído humano no capta.
elefante_asiatico|038|Elefante asiático|g|g|h|d|s1|9|2-5|9|RB|Orejas más pequeñas y un solo dedo en la trompa.
rinoceronte_blanco|039|Rinoceronte blanco|g|g|h|d|a1|9|1-3|13|RB|Pasta con un labio ancho y cuadrado.
hipopotamo|040|Hipopótamo|n|t|h|n|p2|10|2-5|8|RB|De día en el agua, de noche a pastar.
gorila|041|Gorila|g|g|h|d|s1|7|2-5|9||Se golpea el pecho para no tener que pelear.
chimpance|042|Chimpancé|g|s|o|d|s2|5|3-6|9||Fabrica herramientas con ramas.
babuino|043|Babuino|g|g|o|d|a1d1|5|4-8|10||Vive en tropas con amistades que duran años.
liebre|045|Liebre europea|g|s|h|c|l3b1a1|2|1-3|18||Nace con pelo y los ojos abiertos.
conejo|046|Conejo europeo|g|s|h|c|l3b2c1|1|3-7|13||Golpea el suelo con las patas para avisar del peligro.
erizo|047|Erizo europeo|g|s|i|n|b2l1|1|1-1|1.6|H|Unas seis mil púas y mucho sueño en invierno.
ardilla_roja|048|Ardilla roja|g|s|h|d|b3|2|1-3|7|K|Planta árboles sin querer: olvida dónde guardó las semillas.
murcielago_herradura|049|Murciélago grande de herradura|a|s|i|n|b2l1v1|3|4-8|9|H|Emite su sonar por la nariz.
pangolin|050|Pangolín|g|s|i|n|s1a1|3|1-1|2.2||El único mamífero con escamas; se hace una bola.
aguila_real|051|Águila real|a|s|c|d|l2n1|6|1-2|22|P|Reutiliza el mismo nido durante décadas.
aguila_calva|052|Águila calva|a|s|f|d|c1b1|6|1-2|20|P|Roba la pesca de otras aves.
buitre_leonado|053|Buitre leonado|a|c|c|d|l1d1a1|5|2-6|18|P|Planea horas sin mover las alas.
quebrantahuesos|054|Quebrantahuesos|a|s|c|d|l1n1|7|1-1|18|P|Deja caer los huesos desde lo alto para romperlos.
halcon_peregrino|055|Halcón peregrino|a|s|c|d|l1c1|5|1-1|30|P|El animal más rápido del mundo cuando cae en picado.
halcon_sacre|056|Halcón sacre|a|s|c|d|d1a1|5|1-1|28|P|Persigue a ras de suelo en terreno abierto.
buho_real|057|Búho real|a|s|c|n|b1l1|5|1-1|14|P|Vuela sin hacer ruido.
lechuza_comun|058|Lechuza común|a|s|c|n|a1l1|4|1-1|12|P|Caza a oscuras guiándose solo por el oído.
cuervo_grande|059|Cuervo grande|a|s|o|d|l1b1n1v2|3|2-4|15||Resuelve problemas y recuerda caras.
corneja_negra|060|Corneja negra|a|s|o|d|l1b1|3|2-5|14||Deja caer nueces para que se abran.
urraca_comun|061|Urraca común|a|s|o|d|l2b1|2|1-3|12||Se reconoce en un espejo.
arrendajo|062|Arrendajo euroasiático|a|s|o|d|b2|3|1-2|12||Entierra miles de bellotas cada otoño.
ciguena_blanca|063|Cigüeña blanca|a|c|c|d|p1a1|4|2-4|16|M|No canta: castañetea el pico.
grulla_comun|064|Grulla común|a|s|o|d|p2a1|4|3-6|17|M|Baila para su pareja.
garza_real|065|Garza real|a|s|f|d|p2c1|4|1-1|14||Espera inmóvil hasta que el pez se acerca.
flamenco|066|Flamenco común|a|s|p|d|p2c1|4|6-10|16||El rosa le viene de lo que come.
pelicano|067|Pelícano común|p|c|f|d|c1p1|4|3-6|16||Pesca en grupo rodeando el banco.
cormoran|068|Cormorán grande|p|s|f|d|c2|4|2-5|17||Seca las alas abiertas al sol porque se le mojan.
albatros|069|Albatros viajero|p|s|f|d|c1|6|1-3|24||La mayor envergadura entre las aves vivas.
gaviota|070|Gaviota patiamarilla|p|c|o|d|c4|2|4-8|15||Pisotea la hierba para que salgan las lombrices.
frailecillo|071|Frailecillo atlántico|p|s|f|d|c1|3|4-8|18||Lleva una docena de peces cruzados en el pico.
pinguino_emperador|072|Pingüino emperador|n|c|f|d|n2|3|5-9|2||El padre incuba el huevo sobre los pies.
avestruz|073|Avestruz|g|s|h|d|a1d1|4|2-4|19|R|El ave más grande y la que más corre.
emu|074|Emú|g|s|o|d|a1|3|2-3|14|R|El macho cuida solo de los pollos.
casuario|075|Casuario|g|t|h|d|s1|6|1-1|13||Una garra de doce centímetros en cada pata.
pavo_real|076|Pavo real|a|s|o|d|s1|3|1-3|9||El color de su cola no es pigmento: es luz.
faisan|077|Faisán común|a|s|o|d|b1l1|2|1-3|13||Sale del suelo en vertical y con estruendo.
urogallo|078|Urogallo común|a|s|h|c|b1n1|3|1-2|13||Al cantar se queda sordo unos segundos.
pavo_salvaje|079|Pavo salvaje|a|s|o|d|b1|2|3-6|12||Duerme en las ramas.
ganso_comun|080|Ganso común|p|g|h|d|p2l1|2|4-8|17|M|Vuela en V y se turna en cabeza.
anade_real|081|Ánade real|p|s|o|d|p3b1l1|2|3-6|18||Puede dormir con medio cerebro despierto.
cisne|082|Cisne vulgar|p|t|h|d|p1l1|4|2-2|17||Defiende el nido con las alas.
martin_pescador|083|Martín pescador|a|s|f|d|p1b1|4|1-1|12||Entra en el agua como una flecha.
tucan_toco|084|Tucán toco|a|s|h|d|s2|3|1-3|11||Su pico enorme le sirve para enfriarse.
guacamayo|085|Guacamayo azulamarillo|a|s|h|d|s3|3|2-6|14||Forma pareja para toda la vida.
loro_gris|086|Loro gris africano|a|s|h|d|s2|3|2-5|13||Aprende palabras y sabe usarlas.
colibri|087|Colibrí garganta rubí|v|s|n|d|s2l1|3|1-2|10||Bate las alas cincuenta veces por segundo.
golondrina|088|Golondrina común|a|s|i|d|l2a1|3|4-8|14|M|Bebe volando a ras de agua.
vencejo|089|Vencejo común|a|s|i|d|l1c1|4|4-8|20|M|Come, duerme y se aparea en el aire.
pajaro_carpintero|090|Pájaro carpintero|a|s|i|d|b2|3|1-2|11|K|Golpea la madera veinte veces por segundo.
dragon_komodo|091|Dragón de Komodo|g|h|c|d|v1c1|7|1-2|6|V|El mayor lagarto vivo, y es venenoso.
cocodrilo_marino|093|Cocodrilo marino|n|h|c|c|c1p1|9|1-2|7|RX|La mordida más fuerte medida en un animal vivo.
aligator|094|Aligátor americano|n|h|c|c|p2|7|1-3|6|R|La temperatura del nido decide si nacen machos o hembras.
caiman|095|Caimán de anteojos|n|s|c|n|p2s1|5|1-3|5||Una cresta ósea une sus ojos.
tortuga_laud|096|Tortuga laúd|n|c|p|d|c1|5|1-1|2||No tiene concha dura: es piel sobre hueso.
tortuga_boba|097|Tortuga boba|n|c|c|d|c1|4|1-2|2||Vuelve a poner huevos a la playa donde nació.
iguana_verde|099|Iguana verde|g|s|h|d|s2|2|1-3|5|K|Suelta la cola si la agarran.
iguana_marina|100|Iguana marina|n|c|h|d|c1v1|3|3-7|3||El único lagarto que come en el mar.
camaleon_pantera|101|Camaleón pantera|g|s|i|d|s1|2|1-1|0.6|K|Cambia de color según su ánimo.
camaleon_comun|102|Camaleón común|g|s|i|d|l1c1|2|1-1|0.5|K|Cada ojo mira hacia un lado distinto.
gecko_leopardo|103|Gecko leopardo|g|s|i|n|d1|2|1-2|2.5||Guarda reservas en la cola.
gecko_tokay|104|Gecko tokay|g|t|i|n|s1|3|1-1|3|K|Se pega a las paredes con pelos microscópicos.
varano_nilo|105|Varano del Nilo|n|s|c|d|p1a1|5|1-1|7||Roba huevos de cocodrilo.
varano_acuatico|106|Varano acuático asiático|n|s|c|d|p1s1|5|1-1|6||Aguanta media hora bajo el agua.
boa_constrictora|107|Boa constrictora|g|s|c|n|s1|5|1-1|1.6||Nota el corazón de la presa y aprieta hasta que se para.
piton_reticulada|108|Pitón reticulada|g|h|c|n|s1p1|7|1-1|1.6||La serpiente más larga que existe.
piton_bola|109|Pitón bola|g|s|c|n|a1|3|1-1|1.2||Se enrosca con la cabeza dentro cuando tiene miedo.
anaconda_verde|110|Anaconda verde|n|h|c|n|p1|9|1-1|2.4||La serpiente más pesada; caza desde el agua.
cobra_real|111|Cobra real|g|t|c|d|s1|8|1-1|3|V|Come otras serpientes y es la única que hace nido.
vibora_hocicuda|112|Víbora hocicuda|g|t|c|n|l1|0|1-1|1.5|VH|Un cuernecillo levanta la punta de su hocico.
cascabel|113|Cascabel diamantino|g|t|c|n|d2|0|1-1|1.8|V|Añade un anillo al cascabel cada vez que muda.
mamba_negra|114|Mamba negra|g|t|c|d|a1|0|1-1|5|V|Lo negro es el interior de su boca.
serpiente_coral|115|Serpiente coral|g|s|c|n|s1|0|1-1|1.4|V|Sus anillos avisan: no me toques.
serpiente_latigo|116|Serpiente látigo|g|s|c|d|d1l1|3|1-1|3.5||Persigue lagartos con la cabeza en alto.
lagarto_ocelado|117|Lagarto ocelado|g|s|i|d|l1d1|2|1-2|5||El mayor lagarto de Europa.
tuatara|118|Tuátara|g|s|i|n|c1|3|1-1|1.6||Último de un linaje más viejo que los dinosaurios.
tortuga_mordedora|119|Tortuga mordedora|n|t|o|c|p1|5|1-1|1||No cabe en su concha: por eso muerde.
serpiente_marina|120|Serpiente marina de bandas|w|s|f|d|m1|0|1-2|2.5|V|Su cola es un remo.
ajolote|121|Ajolote|w|s|i|n|p1|2|1-2|1.2||Regenera patas, corazón y parte del cerebro.
rana_toro|122|Rana toro|n|s|c|n|p2|2|1-3|3||Come todo lo que le cabe en la boca.
rana_ojos_rojos|123|Rana arborícola de ojos rojos|n|s|i|n|s2|2|1-3|2.4|K|Abre los ojos de golpe para asustar.
rana_dardo|124|Rana dardo dorada|n|c|i|d|s1|0|1-3|2|V|Lleva veneno para diez personas en la piel.
rana_comun|125|Rana común|n|s|i|c|p3b1|1|2-5|3||Respira también por la piel.
rana_bermeja|126|Rana bermeja|n|s|i|c|b1n1|1|1-3|3|H|Puede pasar el invierno bajo el hielo.
sapo_comun|127|Sapo común|n|s|i|n|b1l1|1|1-2|1.4|H|Se hincha y se alza cuando ve una serpiente.
sapo_corredor|128|Sapo corredor|n|s|i|n|d1c1|1|1-2|2||No salta: corre como un ratón.
salamandra_comun|129|Salamandra común|n|s|i|n|b2|2|1-2|0.5||Sale los días de lluvia.
salamandra_gigante|130|Salamandra gigante china|n|s|f|n|b1p1|4|1-1|0.9||El mayor anfibio del mundo.
salamandra_tigre|131|Salamandra tigre|n|s|i|n|a1p1|2|1-1|0.5||Vive bajo tierra y sale con las tormentas.
triton_crestado|132|Tritón crestado|n|s|i|n|p1|2|1-3|0.5||En primavera al macho le crece una cresta.
triton_alpino|133|Tritón alpino|n|s|i|n|l1n1|2|1-3|0.4||Su vientre naranja es un aviso.
cecilia|134|Cecilia anillada|g|s|d|n|s1|0|1-1|0.5||Un anfibio sin patas que cava túneles.
rana_goliat|135|Rana goliat|n|s|c|n|s1p1|3|1-1|4||La rana más grande; mueve piedras para hacer su charca.
trucha|136|Trucha común|w|s|i|d|b3l3n1|0|2-5|4|S|Necesita agua fría y muy limpia.
salmon|137|Salmón atlántico|w|s|f|d|l1b1m1|0|3-6|6|SM|Remonta el río donde nació guiado por el olor.
carpa|138|Carpa común|w|s|o|d|p1a1b1|1|2-4|3|S|Puede vivir más de cincuenta años.
lucio|139|Lucio europeo|w|h|f|d|b1p1|0|1-1|6||Acecha quieto entre las plantas.
siluro|140|Siluro europeo|w|h|f|n|p1a1|6|1-1|4||Saborea el agua con los bigotes.
perca|141|Perca europea|w|s|f|d|b2l1|0|4-8|4|S|Caza en grupo.
esturion|142|Esturión común|w|c|d|d|p1c1|5|1-2|4||Lleva placas de hueso en lugar de escamas.
pirana|143|Piraña roja|w|h|c|d|s2|0|5-9|5|S|Ladra bajo el agua para avisar a las demás.
arapaima|144|Arapaima|w|c|f|d|s1|7|1-2|4||Sube a respirar aire cada diez minutos.
anguila_europea|145|Anguila europea|w|s|c|n|b1p1|0|1-2|2.5|M|Cruza el océano para criar una sola vez.
bagre_electrico|146|Bagre eléctrico|w|t|f|n|a1p1|0|1-1|2|V|Descarga de trescientos cincuenta voltios.
pez_gato|147|Pez gato caminante|w|s|o|n|p1s1|0|1-3|2.5||Cruza por tierra de una charca a otra.
pez_disco|148|Pez disco|w|s|i|d|s1|0|4-7|2|S|Alimenta a sus crías con la piel.
pez_angel|149|Pez ángel|w|s|i|d|s1|0|3-6|2|S|Sus rayas lo esconden entre las raíces.
pez_payaso|150|Pez payaso|w|s|p|d|m1|0|2-4|1.6|S|Todos nacen machos; el mayor se vuelve hembra.
pez_cirujano|151|Pez cirujano azul|w|s|h|d|m2|0|5-9|3|S|Una cuchilla a cada lado de la cola.
pez_leon|152|Pez león|w|t|f|n|m1|0|1-2|1.4|V|Dieciocho espinas venenosas.
pez_globo|153|Pez globo|w|s|o|d|m1|0|1-2|1.2|V|Traga agua hasta triplicar su tamaño.
pez_piedra|154|Pez piedra|k|t|f|n|m1|0|1-1|0.4|V|El pez más venenoso; parece una roca.
pez_espada|155|Pez espada|w|t|f|d|m1|0|1-1|16||Corta el banco con la espada.
atun_rojo|156|Atún rojo|w|s|f|d|m1|0|4-7|14|SM|Mantiene la sangre caliente.
marlin_azul|157|Marlín azul|w|t|f|d|m1|0|1-1|16||Salta fuera del agua cuando caza.
pez_vela|158|Pez vela|w|s|f|d|m1|0|1-2|18||Abre la vela para arrinconar a los peces.
barracuda|159|Barracuda|w|h|f|d|m1|0|2-5|11|S|Le atrae todo lo que brilla.
mero_gigante|160|Mero gigante|w|c|f|d|m1|0|1-1|3||Se traga la presa aspirando.
morena|161|Morena mediterránea|w|t|f|n|m1|0|1-1|2|V|Tiene una segunda mandíbula en la garganta.
tiburon_blanco|162|Tiburón blanco|w|h|c|d|m1|0|1-1|12|X|Nota la corriente eléctrica de un corazón.
tiburon_martillo|163|Tiburón martillo|w|h|f|d|m1|0|2-4|9||Ve por encima y por debajo a la vez.
tiburon_tigre|164|Tiburón tigre|w|h|c|n|m1|0|1-1|8|X|Come cualquier cosa.
raya_manta|165|Raya manta|w|c|p|d|m1|8|1-2|6||El mayor cerebro entre los peces.
ballena_azul|166|Ballena azul|w|c|p|d|m0.3|0|1-1|8|BM|El animal más grande que ha existido.
ballena_jorobada|167|Ballena jorobada|w|c|p|d|m0.5|0|1-2|7|BM|Sus cantos duran veinte minutos.
cachalote|168|Cachalote|w|g|f|d|m0.4|0|1-2|8|B|Baja a dos kilómetros para cazar calamares.
orca|169|Orca|w|c|c|d|m0.6n0.6|12|2-4|15|BR|Cada familia tiene su propio dialecto.
delfin_mular|170|Delfín mular|w|c|f|d|m2|5|3-6|12|R|Se llama por un silbido propio, como un nombre.
marsopa|171|Marsopa común|w|s|f|d|m1|6|1-3|9||Pequeña, tímida y de aleta triangular.
narval|172|Narval|w|s|f|d|n1|10|2-4|7|B|El cuerno es un colmillo que siente el agua.
beluga|173|Beluga|w|c|f|d|n1|8|2-5|6|B|La llaman el canario del mar.
foca_comun|174|Foca común|n|s|f|d|c2n1|4|3-6|3||Duerme en vertical dentro del agua.
leon_marino|175|León marino de California|n|c|f|d|c1|5|3-6|5||Camina sobre las aletas.
morsa|176|Morsa|n|g|c|d|n1|7|2-5|3|B|Usa los colmillos como piolets.
manati|177|Manatí del Caribe|w|c|h|d|p1s1|6|1-3|3||Pariente lejano del elefante.
dugongo|178|Dugongo|w|c|h|d|m1|6|1-3|3.5||Pasta praderas bajo el mar.
tortuga_verde|179|Tortuga verde|n|c|h|d|c2|4|1-3|2.5||Verde por dentro: es el color de su grasa.
pulpo_comun|180|Pulpo común|k|s|c|n|m2|5|1-1|3||Tres corazones y la sangre azul.
pulpo_gigante|181|Pulpo gigante del Pacífico|k|t|c|n|m1|7|1-1|3.5||Pasa por cualquier hueco donde quepa su pico.
calamar_gigante|182|Calamar gigante|w|h|f|n|m0.5|0|1-1|6|B|Ojos del tamaño de un plato.
sepia|183|Sepia común|w|s|c|d|m1|4|1-3|2.5||Cambia de dibujo en menos de un segundo.
medusa_luna|184|Medusa luna|w|c|p|d|m2|0|5-9|0.4|V|Sin cerebro, sin corazón y sin huesos.
medusa_melena|185|Medusa melena de león|w|c|p|d|m1|0|1-3|0.5|V|Tentáculos más largos que una ballena.
mariposa_monarca|186|Mariposa monarca|v|s|n|d|l2a1b1|0|3-7|3|M|Viaja miles de kilómetros sin haber hecho nunca el camino.
mariposa_macaon|187|Mariposa macaón|v|s|n|d|l2c1|0|1-3|3.5||Sube a lo alto de las colinas a buscar pareja.
polilla_atlas|188|Polilla atlas|v|s|n|n|s2|0|1-2|2.5||De adulta no tiene boca.
abeja_melifera|189|Abeja melífera|v|g|n|d|l3b2a1|0|4-8|5|V|Baila para explicar dónde están las flores.
abejorro|190|Abejorro terrestre|v|c|n|d|l2b1|0|1-3|4||Zumba en la flor para soltar el polen.
avispa_comun|191|Avispa común|v|g|o|d|b2l1|0|2-4|5|V|Hace papel masticando madera.
avispon_europeo|192|Avispón europeo|v|t|c|d|b1|0|1-3|6|V|Caza otras avispas.
hormiga_roja|193|Hormiga roja|b|g|o|d|b2l1|0|6-10|0.25||Levanta montículos orientados al sol.
hormiga_cortadora|194|Hormiga cortadora de hojas|b|c|h|d|s3|0|6-10|0.3||Cultiva hongos: es agricultora.
termita|195|Termita subterránea|b|s|h|d|a2s1|0|6-10|0.2||Sus torres tienen aire acondicionado.
escarabajo_rinoceronte|196|Escarabajo rinoceronte|b|c|h|n|s1b1|2|1-1|0.3||Mueve cientos de veces su peso.
ciervo_volante|197|Escarabajo ciervo volante|b|c|h|c|b1|2|1-1|0.3||Pasa cinco años como larva y un verano como adulto.
escarabajo_pelotero|198|Escarabajo pelotero|b|c|d|d|a2d1|0|1-3|0.35||Se orienta por la Vía Láctea.
mariquita|199|Mariquita de siete puntos|b|c|i|d|l2b1|0|1-3|0.2||Come miles de pulgones en su vida.
libelula|200|Libélula emperador|v|s|i|d|p3b1|0|2-4|8||Atrapa casi todo lo que persigue.
mantis|201|Mantis religiosa|b|s|i|d|l1a1|2|1-1|0.4||Gira la cabeza para mirarte.
saltamontes|202|Saltamontes verde|b|s|h|d|l2a2|0|2-4|1.6||Oye con las patas.
grillo|203|Grillo común|b|s|o|n|l2b1|0|2-4|1.4||Canta más deprisa cuanto más calor hace.
cigarra|204|Cigarra|b|s|h|d|l1a1c1|0|1-3|0.5||Vive años bajo tierra para cantar unas semanas.
insecto_palo|205|Insecto palo|b|s|h|n|s1|0|1-1|0.2||Se balancea como una rama con viento.
insecto_hoja|206|Insecto hoja|b|s|h|n|s1|0|1-2|0.2||Imita hasta los mordiscos de la hoja.
mosquito|207|Mosquito común|v|h|c|n|p3s1|0|5-9|2.5||Solo pican las hembras.
tabano|208|Tábano bovino|v|h|c|d|p1a1|0|1-3|6||No pica: corta.
mosca_verde|209|Mosca verde|v|c|d|d|a1d1p1|0|3-6|4||Saborea con las patas.
cucaracha_silbadora|210|Cucaracha silbadora|b|s|d|n|s1|2|2-4|0.6||Silba soltando el aire por los costados.
tarantula_goliat|211|Tarántula goliat|b|t|c|n|s1|4|1-1|0.9|V|La araña más pesada del mundo.
arana_lobo|212|Araña lobo|b|s|c|n|l1b1|0|1-2|1.2||Lleva a sus crías en la espalda.
viuda_negra|213|Viuda negra|b|s|c|n|d1l1|0|1-1|0.4|V|Un reloj de arena rojo en el vientre.
arana_jardin|214|Araña de jardín|b|s|c|d|b1l1|0|1-1|0.3||Se come la tela cada noche y teje otra.
escorpion_emperador|215|Escorpión emperador|b|t|c|n|s1a1|3|1-1|0.7|V|Brilla en azul bajo la luna.
escorpion_amarillo|216|Escorpión amarillo|b|t|c|n|d2|0|1-2|0.8|V|Pinzas finas, veneno fuerte.
garrapata|217|Garrapata común|b|h|c|c|b1|0|1-3|0.05||Puede esperar un año a que pase alguien.
cangrejo_rojo|218|Cangrejo rojo|b|s|o|d|c2|0|4-9|1.2|M|Millones bajan al mar en la misma semana.
cangrejo_ermitano|219|Cangrejo ermitaño|b|s|d|d|c2|2|2-5|0.3||Hace cola para cambiar de concha.
cangrejo_arana|220|Cangrejo araña japonés|k|c|d|n|m1|0|1-3|0.8||Casi cuatro metros de pinza a pinza.
langosta_europea|221|Langosta europea|k|s|o|n|m1|0|1-3|1.4||Viaja por el fondo en fila india.
bogavante|222|Bogavante americano|k|t|o|n|m1|0|1-1|1.2||Una pinza corta y la otra tritura.
camaron_mantis|223|Camarón mantis|k|t|c|d|m1|0|1-1|1.6||Su golpe hace hervir el agua.
gamba|224|Gamba común|k|s|d|n|m1|0|5-9|1||Huye hacia atrás de un coletazo.
cangrejo_violinista|225|Cangrejo violinista|b|s|d|d|c1p1|0|5-9|0.9||Saluda con una pinza tan grande como él.
tyrannosaurus_rex|226|Tyrannosaurus rex|g|h|c|d|v0.6s0.2|14|1-1|12|RXBQ|Rompía los huesos de un mordisco.
velociraptor|227|Velociraptor|g|h|c|c|v1d0.5|7|3-5|17|Q|Tenía plumas y el tamaño de un pavo.
triceratops|228|Triceratops|g|g|h|d|v1s0.3a0.2|9|2-4|9|RBQ|Un cráneo de dos metros y medio.
stegosaurus|229|Stegosaurus|g|g|h|d|v0.7b0.2|8|1-3|6|RBQ|Cuatro púas en la cola, para defenderse.
brachiosaurus|230|Brachiosaurus|g|c|h|d|v0.4s0.25|12|1-3|5|RBQ|Comía a la altura de un cuarto piso.
apatosaurus|231|Apatosaurus|g|c|h|d|v0.4p0.3|12|1-3|5|RBQ|Restallaba la cola como un látigo.
diplodocus|232|Diplodocus|g|c|h|d|v0.4a0.2|12|1-3|5|RBQ|Dientes como lápices para peinar ramas.
ankylosaurus|233|Ankylosaurus|g|t|h|d|v0.7|9|1-1|5|RBQ|Hasta los párpados tenía acorazados.
spinosaurus|234|Spinosaurus|n|h|c|d|p0.4|14|1-1|9|RXBQ|Cazaba en el agua con una vela en el lomo.
allosaurus|235|Allosaurus|g|h|c|d|v0.5|11|1-2|13|RXQ|Golpeaba con la mandíbula abierta, como un hacha.
deinonychus|236|Deinonychus|g|h|c|d|v0.6b0.2|7|3-5|14|RQ|Sujetaba la presa con la garra curva.
carnotaurus|237|Carnotaurus|g|h|c|d|d0.4|11|1-1|15|RXQ|Dos cuernos y unos brazos diminutos.
parasaurolophus|238|Parasaurolophus|g|s|h|d|p0.6v0.5|5|3-6|12|RQ|La cresta sonaba como un trombón.
pachycephalosaurus|239|Pachycephalosaurus|g|t|h|d|v0.5l0.3|6|1-3|12|RQ|Un casco de hueso de veinticinco centímetros.
iguanodon|240|Iguanodon|g|g|h|d|v0.5b0.3|6|2-5|9|RQ|Un pulgar en forma de estaca.
gallimimus|241|Gallimimus|g|s|o|d|a0.5d0.3|4|3-7|19|RQ|Corría como un avestruz.
therizinosaurus|242|Therizinosaurus|g|t|h|d|b0.2s0.2|10|1-1|6|RBQ|Las garras más largas que se conocen, para comer plantas.
mosasaurus|243|Mosasaurus|w|h|c|d|m0.3|0|1-1|12|XBQ|Un lagarto marino de trece metros.
plesiosaurus|244|Plesiosaurus|w|s|f|d|m0.5|10|1-2|7|RQ|Volaba bajo el agua con cuatro aletas.
pteranodon|245|Pteranodon|a|s|f|d|c0.7v0.7|7|2-5|18|RFQ|Sin dientes y con seis metros de alas.
quetzalcoatlus|246|Quetzalcoatlus|a|c|c|d|a0.4d0.4|10|1-2|20|RFBQ|Alto como una jirafa y capaz de volar.
dimetrodon|247|Dimetrodon|g|t|c|d|p0.5v0.5|7|1-2|7|RQ|Más pariente tuyo que de los dinosaurios.
megalodon|248|Megalodón|w|h|c|d|m0.2|0|1-1|12|XBQ|Dientes como una mano abierta.
smilodon|249|Smilodon|g|h|c|c|n0.5a0.3|8|1-3|14|RXQ|Colmillos de veintiocho centímetros.
rinoceronte_lanudo|251|Rinoceronte lanudo|g|g|h|d|n0.6|8|1-2|12|RBQ|Apartaba la nieve con el cuerno.
megatherium|252|Megatherium|g|c|h|d|b0.2s0.2|8|1-1|5|RBQ|Un perezoso del tamaño de un elefante.
doedicurus|253|Doedicurus|g|g|h|d|a0.4|7|1-2|5|RQ|Una maza con púas al final de la cola.
arthropleura|254|Arthropleura|g|c|h|n|p0.5s0.3|5|1-2|1.6|Q|El mayor artrópodo terrestre de la historia.
titanoboa|255|Titanoboa|n|h|c|n|p0.3|12|1-1|4|XBQ|Una tonelada de serpiente.
elasmosaurus|256|Elasmosaurus|w|c|f|d|m0.4|12|1-2|7|RBQ|Setenta y dos vértebras en el cuello.
sarcosuchus|257|Sarcosuchus|n|h|c|c|p0.4|12|1-1|7|RXBQ|Un cocodrilo de once metros.
giganotosaurus|258|Giganotosaurus|g|h|c|d|d0.3|15|1-1|13|RXBQ|Más largo que el tiranosaurio.
compsognathus|259|Compsognathus|g|s|c|d|v1s0.4|3|5-9|13|Q|Un cazador del tamaño de una gallina.
dunkleosteus|260|Dunkleosteus|w|h|f|d|m0.3|0|1-1|8|XQ|Cuchillas de hueso en lugar de dientes.
grifo|261|Grifo|e|t|c|d|l0.3|12|1-2|12|RFZ|Mitad águila, mitad león: guarda vetas de oro.
hipogrifo|262|Hipogrifo|e|g|o|d|l0.25b0.2|10|1-2|14|RFZ|Exige una reverencia antes de dejar que te acerques.
fenix|263|Fénix|a|s|h|d|v0.35|13|1-1|20|Z|Cuando muere, renace de sus cenizas.
unicornio|264|Unicornio|g|s|h|c|b0.3|11|1-2|17|RZ|Solo se deja ver al alba y al anochecer.
pegaso|265|Pegaso|e|s|h|d|l0.25n0.15|11|1-3|16|RFZ|Donde golpea con el casco nace un manantial.
quimera|266|Quimera|g|t|c|d|v0.25|0|1-1|13|XZ|León, cabra y serpiente en un solo cuerpo.
manticora|267|Mantícora|e|h|c|n|d0.25|0|1-1|13|XVZ|Rostro humano y aguijón de escorpión.
basilisco|268|Basilisco|g|t|c|d|d0.15p0.2|0|1-1|7|XVZ|Mejor no mirarlo a los ojos.
hidra|269|Hidra|n|t|c|d|p0.25|0|1-1|8|XVBZ|Cinco cabezas que no siempre están de acuerdo.
cerbero|270|Cerbero|g|t|c|n|v0.25|14|1-1|14|RXZ|Dos cabezas duermen mientras la otra vigila.
minotauro|271|Minotauro|g|t|h|d|v0.2d0.1|0|1-1|9|XZ|Nunca olvida un camino.
satiro|272|Sátiro|g|c|o|d|b0.25|0|1-3|8|Z|Prefiere la música a la pelea.
fauno|273|Fauno|g|s|h|d|b0.3|0|1-3|10|Z|Conoce a cada árbol por su nombre.
centauro|274|Centauro|g|g|o|d|a0.25b0.15|0|2-4|16|Z|No admite jinete: es su propio dueño.
esfinge|275|Esfinge|g|c|c|d|d0.25|0|1-1|12|Z|Pregunta antes de decidir si tiene hambre.
harpia|276|Harpía|a|h|c|d|c0.2l0.15|0|2-4|15|Z|Baja en picado sobre los descuidados.
sirena|277|Sirena|w|c|f|d|m0.4|0|1-3|8|Z|Si la oyes cantar, mira dónde pisas.
triton|278|Tritón|w|g|f|d|m0.25|0|1-2|9|Z|Guardián de los arrecifes.
kraken|279|Kraken|w|h|c|n|m0.1|0|1-1|8|XBZ|El remolino que deja al hundirse arrastra barcos.
leviatan|280|Leviatán|w|t|c|d|m0.12|0|1-1|11|XBZ|Una serpiente del largo de un galeón.
yeti|281|Yeti|g|t|o|d|n0.35|0|1-1|9|XBZ|Sus huellas miden el doble que las tuyas.
troll_montana|282|Troll de montaña|g|h|c|n|l0.15n0.15|0|1-1|6|XBZ|El sol le sienta fatal: solo sale de noche.
gigante_piedra|283|Gigante de piedra|g|c|d|d|l0.12v0.12|0|1-1|4|BZ|Pasa siglos quieto y la hierba le crece encima.
golem_barro|284|Gólem de barro|g|g|x|d|p0.15|0|1-1|4|BZ|Obedece la palabra escrita en su frente.
golem_hierro|285|Gólem de hierro|g|g|x|d|v0.15|0|1-1|4.5|BZ|Un horno le arde en el pecho.
hombre_lobo|286|Hombre lobo|g|h|c|n|b0.3|0|1-2|14|XZ|De día nadie sabe quién es.
vampiro_bestial|287|Vampiro bestial|e|h|c|n|v0.15b0.1|0|1-1|13|XZ|Cuelga boca abajo hasta que cae la noche.
kitsune|288|Kitsune|g|s|o|n|b0.2s0.15|10|1-1|15|Z|Le sale una cola nueva cada cien años.
naga|289|Naga|g|t|c|d|s0.2p0.15|0|1-1|6|VZ|Guarda la entrada de los templos hundidos.
roc|290|Roc|a|t|c|d|l0.1d0.1|15|1-1|24|RFXBZ|Capaz de llevarse un elefante entre las garras.
pizco|319|Pizco|e|c|o|d|l0.5b0.5s0.4c0.4v0.4|4|3-5|13|Z|Un dragón del tamaño de un gato. Vive en pandillas y colecciona cosas que brillan.
ciervo_cristal|321|Ciervo de cristal|g|s|h|c|n0.4l0.25|8|1-3|16|RZ|Las astas le crecen como la escarcha en una ventana, y en primavera las muda.
lobo_bruma|322|Lobo de bruma|g|h|c|n|b0.3l0.2p0.2|10|2-4|16|RZ|Donde pisa, la hierba amanece mojada.
oso_musgoso|323|Oso musgoso|g|t|o|d|b0.35s0.2|10|1-1|11|RZ|Lleva un arbolito a la espalda. Nadie sabe quién plantó a quién.
felino_espinas|324|Felino de espinas|g|h|c|c|s0.25a0.2|9|1-1|15|Z|Afila sus púas contra la corteza antes de cazar.
jabali_acorazado|325|Jabalí acorazado|g|g|o|d|b0.35a0.25|7|1-3|12|RZ|Abre caminos en la maleza que después usan todos los demás.
cabra_luminosa|326|Cabra luminosa|g|s|h|n|l0.35n0.25|5|2-5|11|KZ|De lejos, un rebaño de noche parece una aldea en la ladera.
ave_cuchilla|327|Ave cuchilla|a|h|c|d|l0.3d0.25v0.15|0|1-2|24|PZ|Sus plumas suenan a acero cuando pliega las alas.
buho_ambar|328|Búho de ojos ámbar|a|s|c|n|b0.35s0.2|6|1-2|14|Z|Gira la cabeza por completo, y si te mira a ti es que ya sabía que venías.
cuervo_ceniza|329|Cuervo de ceniza|a|s|d|d|v0.6|5|2-5|15|Z|Hace el nido en chimeneas de lava apagadas.
serpiente_raices|330|Serpiente de raíces|g|t|c|d|s0.3b0.2|0|1-1|4.5|Z|Se queda tan quieta que le salen brotes.
rana_luminiscente|331|Rana luminiscente|n|s|i|n|p0.5s0.4|3|2-5|5|Z|Cada charca brilla de un color distinto.
sapo_toxico|332|Sapo tóxico|n|g|i|n|p0.4s0.1|0|1-2|3.5|VZ|Ni las moscas se le acercan.
tortuga_fortaleza|333|Tortuga fortaleza|g|c|h|d|a0.15p0.12c0.12|14|1-1|3.2|RBZ|En su caparazón han crecido torres de piedra. Hay quien jura haber visto luz en una ventana.
lagarto_obsidiana|334|Lagarto de obsidiana|g|t|c|d|v0.4|9|1-2|9|Z|Muda la coraza una vez al año, y cada esquirla corta como un cuchillo.
anguila_relampago|335|Anguila relámpago|w|t|f|n|p0.2s0.15m0.25|0|1-1|9|Z|Las noches de tormenta sube a la superficie.
pez_farol|336|Pez farol abisal|w|h|f|n|m0.35|0|1-2|6|Z|Si ves una lucecita verde bajo el agua, no es un farol.
tiburon_negro|337|Tiburón de arrecife negro|w|h|c|c|m0.3|0|1-2|11|XZ|Es tan viejo que le han crecido corales en el lomo.
ballena_cristal|338|Ballena de cristal|w|c|p|d|m0.12|12|1-1|8|RBZ|Cuando salta, el sol se rompe en colores.
medusa_azul|339|Medusa de luz azul|w|c|p|n|m0.5|0|3-6|1.2|VZ|Un banco entero parece un cielo al revés.
cangrejo_volcanico|340|Cangrejo volcánico|n|t|d|d|v0.45|7|1-2|4|Z|Lleva un volcán pequeño a cuestas, y a veces entra en erupción.
escarabajo_hierro|341|Escarabajo de hierro|g|g|d|c|v0.25l0.2d0.15|6|1-2|3.5|Z|Golpea las rocas con el cuerno y suena como una herrería.
mariposa_espectral|342|Mariposa espectral|v|s|n|n|b0.5p0.4s0.4|0|2-5|4|Z|Solo se posa donde alguien ha dormido.
avispa_cristal|343|Avispa de cristal|v|t|n|d|n0.3d0.4|0|3-6|9|VZ|Su panal parece una lámpara colgada de una rama.
arana_seda|344|Araña de seda negra|g|h|i|n|s0.3b0.2|0|1-1|7|VZ|Teje velos entre sus propias patas.
escorpion_dunas|345|Escorpión de dunas|g|h|c|n|d0.4|0|1-1|7|VZ|Tiene dos aguijones, por si falla el primero.
raptor_ceniza|346|Raptor de ceniza|g|h|c|c|v0.4|11|2-3|17|RZ|Corre sobre lava recién enfriada sin quemarse.
coloso_cornudo|347|Coloso cornudo|g|g|h|d|a0.12l0.12|18|1-1|9|RBZ|Las aves anidan en su lomo creyendo que es una colina.
seis_patas|348|Bestia de seis patas|g|g|c|d|a0.15d0.15l0.12|12|1-2|20|RKZ|Nunca tiene menos de tres patas en el suelo.
acechador|349|Acechador subterráneo|g|h|c|n|d0.2l0.2v0.1|0|1-1|9|Z|No tiene ojos, y no los echa de menos.
devorador_raices|350|Devorador de raíces|g|g|h|d|s0.2b0.2|13|1-2|7|RBZ|Donde come nace un claro, y en el claro, un bosque nuevo.`;

/** Fichas de los animales que ya estaban en el juego, con sus nombres del dossier. */
const OLD = { lobo: ['001', 'Lobo gris', 'c', 'c', 'Aúlla para reunir a la manada a kilómetros.'], jaguar: ['009', 'Jaguar', 'c', 'c', 'Muerde el cráneo, no el cuello.', 'X'], oso: ['011', 'Oso pardo', 'o', 'd', 'Engorda en otoño y duerme en invierno.', 'XH'], jabali: ['020', 'Jabalí', 'o', 'c', 'Ara el suelo con el hocico.'], ciervo: ['021', 'Ciervo rojo', 'h', 'c', 'En otoño brama toda la noche.'], bufalo: ['027', 'Búfalo africano', 'h', 'd', 'La manada vuelve a por los suyos.'], caballo: ['028', 'Caballo salvaje', 'h', 'd', 'Duerme de pie y se turna para vigilar.'], cabra: ['030', 'Cabra montés', 'h', 'd', 'Cada pezuña se agarra como una pinza.', 'K'], camello: ['034', 'Dromedario', 'h', 'd', 'Cierra la nariz contra la arena.'], carpincho: ['044', 'Capibara', 'h', 'c', 'El roedor más grande y el más tranquilo.'], cocodrilo: ['092', 'Cocodrilo del Nilo', 'c', 'c', 'Lleva a sus crías dentro de la boca.', 'X'], tortuga: ['098', 'Tortuga mediterránea', 'h', 'd', 'Lleva la casa puesta y ninguna prisa.', 'H'], mamut: ['250', 'Mamut lanudo', 'h', 'd', 'Colmillos de cuatro metros para apartar la nieve.', 'BQ'], tapir: ['', 'Tapir', 'h', 'n', 'Siembra la selva con lo que come.'], gacela: ['', 'Gacela', 'h', 'd', 'Bota para demostrar que está en forma.'], yak: ['', 'Yak', 'h', 'd', 'Respira bien donde falta el aire.'], varano: ['', 'Varano de fuego', 'c', 'd', 'Duerme sobre la roca caliente.'] };

export const FAM = [['mam', 'Mamíferos'], ['ave', 'Aves'], ['rep', 'Reptiles y anfibios'], ['pez', 'Peces y mar'], ['bic', 'Insectos y arácnidos'], ['pre', 'Prehistóricos'], ['mit', 'Criaturas míticas'], ['ori', 'Originales de Empíreo']];
const famOf = (id) => (id < 50 ? 'mam' : id === 50 ? 'mam' : id < 91 ? 'ave' : id < 136 ? 'rep' : id < 186 ? 'pez' : id < 226 ? 'bic' : id < 261 ? 'pre' : id < 291 ? 'mit' : id < 321 ? 'dra' : 'ori');
export const ZONA = { l: 'laderas', b: 'bosque', s: 'selva', a: 'sabana', d: 'desierto', p: 'pantano', n: 'nieve', v: 'volcan', c: 'costa', m: 'mar' };
export const EATS = { h: ['fiber', 'berry', 'herb'], c: ['meat', 'cooked', 'fish'], f: ['fish', 'fishc'], o: ['berry', 'meat', 'egg'], i: ['egg', 'berry'], n: ['berry', 'herb'], d: ['fiber', 'meat'], p: ['fish', 'herb'], x: [] };
export const DIETA = { h: 'plantas', c: 'carne', f: 'peces', o: 'de todo', i: 'insectos', n: 'néctar', d: 'restos', p: 'plancton', x: 'nada' }, HORA = { d: 'de día', n: 'de noche', c: 'al alba y al anochecer' }, TRATO = { shy: 'Huye de la gente', guard: 'Se defiende', hunt: 'Caza', turf: 'Defiende su territorio', calm: 'Tranquilo' };
const T = { s: 'shy', g: 'guard', h: 'hunt', t: 'turf', c: 'calm' }, clampR = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

/** De una línea de datos a un animal jugable: la vida, la fuerza y el botín salen de su tamaño real. */
function row(s) {
  const [k, id, n, m, t, diet, act, zone, need, herd, run, fl, say] = s.split('|'), [h, L, plan] = DIM[k] || [1, 1, 'quad'], V = h * h * L * (plan === 'snake' ? 0.12 : plan === 'fish' || plan === 'ceph' ? 0.5 : plan === 'human' ? 1.1 : plan === 'bird' ? 0.3 : 0.3), r = V ** 0.333, small = 'bv'.includes(m), c = T[t], myth = fl.includes('Z') && fl.includes('X') ? 1.5 : 1;
  const Z = {}; for (const [, q, w] of zone.matchAll(/([a-z])([\d.]+)/g)) Z[ZONA[q]] = +w; const v = +run, bite = { hunt: 19, turf: 18, guard: 16, shy: 8, calm: 7 }[c];
  return [k, { id, n, m, t: c, diet, act, zone: Z, need: +need, herd: herd.split('-').map(Number), fl, say, fam: famOf(+id), plan, len: L, tall: h, w: small ? v * 0.5 : Math.min(2.4, Math.max(v * 0.11, Math.min(v, 0.35))), run: v, hp: small ? 3 : clampR((6 + 165 * V ** 0.6) * myth, 5, 3200), dmg: small ? (fl.includes('V') ? 5 : 1) : Math.max(1, Math.round(bite * r * myth * (fl.includes('X') ? 1.25 : 1))), hit: plan === 'human' || k.startsWith('oso') || 'gorila gloton megatherium therizinosaurus cerbero'.includes(k) ? 'claw' : ['guard', 'shy', 'calm'].includes(c) && plan === 'quad' && h > 0.6 ? 'ram' : plan === 'bird' ? 'claw' : 'bite', eat: EATS[diet], give: small ? {} : 'x' === diet ? { stone: 8 } : 'wk'.includes(m) ? { fish: clampR(V * 9, 1, 14) } : { meat: clampR(V * 11, 1, 18), hide: plan === 'bird' ? 0 : clampR(V * 8, 0, 16) }, climb: fl.includes('K') ? 1.7 : undefined, wet: m === 'n' || undefined, venom: fl.includes('V'), ride: fl.includes('R'), wings: fl.includes('F'), small, sea: 'wk'.includes(m), air: 'apev'.includes(m), brave: need === '0' ? undefined : 0.7 }];
}
export const NEW = Object.fromEntries(DATA.trim().split('\n').map(row));
/** Une las especies nuevas a la tabla de animales del juego, siempre detrás de las antiguas (la red envía su posición en la lista). */
export function enlarge(B) {
  for (const k in OLD) if (B[k]) { const [id, n, diet, act, say, fl = ''] = OLD[k]; Object.assign(B[k], { id, n, diet, act, say, fl: fl + 'R', fam: id === '250' ? 'pre' : ['cocodrilo', 'tortuga', 'varano'].includes(k) ? 'rep' : 'mam', m: B[k].wet ? 'n' : 'g', plan: 'quad', ride: k !== 'tortuga', old: true }); }
  return Object.assign(B, NEW);
}
/** Estación del año: cada una dura siete días de juego. */
export const SEASONS = ['primavera', 'verano', 'otoño', 'invierno'], DAY = 960, season = (t = Date.now() / 1000) => Math.floor(t / DAY / 7) % 4;
/** Cuánto abunda una especie ahora: migraciones, hibernación y horario. */
export function abund(K, night, sea = season()) { const f = K.fl || ''; let w = 1; if (f.includes('M') && sea === 3) w *= 0.15; if (f.includes('H') && sea === 3) w *= 0.1; if (K.small && sea === 3) w *= 0.3; const a = K.act; w *= a === 'd' ? (night > 0.6 ? 0.12 : 1) : a === 'n' ? (night > 0.5 ? 1.3 : 0.05) : night > 0.2 && night < 0.9 ? 1.4 : 0.6; return w; }
