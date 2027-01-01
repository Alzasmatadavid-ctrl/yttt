/* Lo que dice la gente. Una frase por línea, con su condición delante si la tiene:  condición&condición :: frase
   Marcas: {él|ella} según quien habla · [él|ella] según quien juega · <tú|usted> según el trato · %x datos del momento.
   Condiciones: rasgo>.6, rasgo<.4, rel>=2, rol=, clase=, reino=, animo=, noche, lluvia, tormenta, armado, herido, dragon, dias>3, hoy, nombre.
   Este archivo se puede ampliar sin tocar el programa: cuantas más líneas, menos se repite nadie. */
const T = {
  /* ---------- Saludos ---------- */
  hola0: `
%h, [viajero|viajera]. No <te|le> había visto por aquí. ¿<Vienes|Viene> de lejos?
%h. <Perdona|Perdone> que mire, es que aquí nos conocemos todos.
%h. ¿Primera vez en %p?
sociabilidad>.64 :: ¡Cara nueva! %h. Me llamo %y. ¿Y <tú|usted>?
sociabilidad>.7&humor>.5 :: ¡%h! Si <preguntas|pregunta> por mí, todo lo bueno es verdad.
curiosidad>.64 :: %h. Esas botas han andado mucho. ¿De dónde <vienes|viene>?
curiosidad>.7 :: ¡%h! No <me digas|me diga>: <vienes|viene> del otro lado de la bruma. ¿No? ¿De dónde, entonces?
humor>.66 :: %h. Si <buscas|busca> a quien cobra los impuestos, no soy yo.
desconfianza>.62 :: ¿Nos conocemos? Creo que no. <Di|Diga> qué <buscas|busca>.
desconfianza>.62&noche :: No son horas de andar por ahí. ¿Quién <eres|es>?
desconfianza>.7&armado :: Las manos donde yo las vea. Y ahora, %h.
sociabilidad<.38 :: %h.
sociabilidad<.38&paciencia<.45 :: Estoy con algo. <Di|Diga>.
clase=guardia :: Alto. ¿Nombre y asunto?
clase=guardia&disciplina>.7 :: %h. Si <vas|va> a pasar, las armas quietas.
clase=comerciante :: %h. <Mira|Mire> sin prisa, que mirar no cuesta.
clase=comerciante&ambicion>.66 :: %h. <Tienes|Tiene> cara de saber lo que vale una cosa.
clase=noble :: %h. No recuerdo que nos hayan presentado.
rol=herrero :: %h. Cuidado con las chispas. ¿Qué <necesitas|necesita>?
rol=carpintero :: %h. Ojo con esa tabla, que está sin lijar.
rol=campesino :: %h. <Pisa|Pise> por el borde, que está recién sembrado.
rol=monje :: %h. Aquí se entra sin llamar. ¿Qué <te|le> trae?
rol=sanador :: %h. ¿<Vienes|Viene> de visita o <te|le> duele algo?
rol=sanador&herido :: <Siéntate|Siéntese>. Esa herida no tiene buena pinta.
rol=bardo :: ¡%h! <Dime|Dígame> un nombre y <te|le> hago un verso antes de que se enfríe la sopa.
rol=erudito :: Un momento, que pierdo la línea… Ya. %h. ¿Qué <buscas|busca>?
rol=pescador :: %h. Hoy el agua habla bajo. Eso es bueno.
rol=minero :: %h. <Perdona|Perdone> la cara: el hollín no sale.
rol=cazador :: Chist… Nada, ya se ha ido. %h.
rol=viajero :: %h. Yo también soy de fuera. Con [otro|otra] al lado se nota menos.
rol=anciano :: %h, criatura. <Ven|Venga> donde <te|le> vea bien.
rol=tabernero :: ¡%h! <Pasa|Pase> y <cierra|cierre>, que se va el calor.
rol=jinete :: %h. <Miras|Mira> mucho al cielo. Buena señal.
rol=soldado :: No <deberías|debería> estar aquí.
reino=siroco :: %h. Primero el agua, luego los negocios. ¿<Tienes|Tiene> sed?
reino=colmillo :: %h. <Entra|Entre> en calor y <habla|hable>.
reino=arbol :: %h. <Pisa|Pise> despacio: las raíces se notan.
reino=concha :: ¡%h! ¿Barco o camino?
reino=ceniza :: %h. No <respires|respire> muy hondo. Es la ceniza.
dragon :: %h… ¿Eso que viene <contigo|con usted> muerde?
dragon&valentia<.4 :: Desde aquí <te|le> oigo bien. No hace falta que se acerque… eso.
lluvia :: <Ponte|Póngase> a cubierto, que esto no para.
tormenta :: ¿Con este cielo y en la calle? <Pasa|Pase>, <pasa|pase>.
armado&valentia<.5 :: %h… ¿<Puedes|Puede> guardar eso? Me pone {nervioso|nerviosa}.
animo=miedo :: ¿Quién va? …<Perdona|Perdone>. Andamos con los nervios de punta.
animo=enfado :: ¿Qué? …%h. No es por <ti|usted>.
animo=cansancio :: %h… <Perdona|Perdone> el bostezo.`,
  hola2: `
Buenas. ¿En qué <te|le> ayudo?
Hola, hola. <Dime|Dígame>.
Lo mismo digo.
Aquí me <tienes|tiene>.
nombre :: Hola, %n. Aquí me <tienes|tiene>.
sociabilidad>.6 :: ¡Así me gusta, con educación! ¿Qué <te|le> trae por aquí?
sociabilidad>.6&humor>.6 :: ¡Hola otra vez! Esto se nos da bien.
sociabilidad<.4 :: Sí. Hola.
sociabilidad<.4&desconfianza>.6 :: Ya. ¿Y qué <quieres|quiere>?
paciencia<.4 :: Hola. ¿Y bien?
disciplina>.7 :: Buenas. Tengo un rato, no más.
rel>=2 :: Da gusto <verte|verle>. De verdad.
rel<0 :: El saludo es gratis. Lo demás, ya veremos.
rel<-1 :: No <te|le> he dicho que <te acerques|se acerque>.
  `,
  hola1: `
%h otra vez.
nombre :: Ah, %n. %h.
nombre :: %h, %n. ¿Qué tal el camino?
nombre&sociabilidad>.6 :: ¡%n! ¿Cómo va eso?
hoy :: ¿Se <te|le> ha olvidado algo?
hoy&sociabilidad>.6 :: ¿Otra vez por aquí? Me alegro.
hoy&humor>.62 :: <Vienes|Viene> más que mi sombra. Y ella no trae conversación.
hoy&sociabilidad<.4 :: Otra vez.
rel>=2&nombre :: ¡%n! Justo hoy me acordaba de <ti|usted>.
rel>=2&nombre&desconfianza>.6 :: %n. Sí, me fío. No <me hagas|me haga> repetirlo.
rel>=3 :: ¡<Has|Ha> vuelto! Pensé que <seguirías|seguiría> por las montañas.
rel>=3&nombre :: ¡%n! <Acércate|Acérquese>, que <te|le> cuento.
rel>=3&dias>3&nombre :: ¡%n! Hace %g días que no <te|le> veía. Ya empezaba a preguntar.
rel>=3&noche&nombre :: ¿%n? ¿A estas horas? <Pasa|Pase>, que aún queda fuego.
rel>=4&nombre :: Mira quién asoma. %n, esta es <tu|su> casa.
rel>=4&dias>2 :: Se nota cuando no <estás|está>. %h.
rel>=3&herido&nombre :: ¡%n! ¿Qué <te|le> ha pasado? <Siéntate|Siéntese>.
rel>=2&dragon :: ¡Y <has|ha> venido con compañía! Que no pise el huerto, por favor.
rel<0 :: Ah. <Tú|Usted>.
rel<0&sociabilidad>.5 :: No esperaba <verte|verle>. Y no sé si me alegro.
rel<=-2 :: No tengo nada que <decirte|decirle>.
rel<=-2&valentia>.6 :: <Tienes|Tiene> poca vergüenza viniendo aquí.
rel<=-2&valentia<.4 :: Por favor… no quiero problemas.
rel<=-2&clase=guardia :: <Te|Le> estoy vigilando.`,
  /* Alguien sabe que has pegado o amenazado a una persona */
  infamia: `
Ah. <Tú|Usted>. %f
Ya sé quién <eres|es>. %f
Desde ahí <te|le> oigo bien. %f
valentia>.6 :: ¿Y <vienes|viene> con tan poca vergüenza? %f
valentia>.6&paciencia<.5 :: <Habla|Hable> rápido y <márchate|márchese>. %f
valentia<.4 :: Por favor, no <te acerques|se acerque> más. %f
valentia<.4 :: No quiero problemas. %f
clase=guardia :: Las manos donde yo las vea. %f
clase=guardia&disciplina>.7 :: Un paso atrás. %f
disciplina>.7 :: Aquí no se hace eso. %f
generosidad>.7 :: Quiero pensar que hubo un motivo. %f
desconfianza>.62 :: No me equivocaba con <tu|su> cara. %f
rol=sanador :: He tenido que curar lo que <haces|hace>. %f
rol=anciano :: A mi edad ya he visto a muchos como <tú|usted>. %f
rel>=2 :: Dime que no es verdad. %f
rel>=2&nombre :: %n… No me lo esperaba de <ti|usted>. %f`,
  /* Llega a oídos de alguien que todavía no ha hablado contigo */
  fama: `
Un momento. ¿No <eres|es> <tú|usted>…? %f
%h. <Te|Le> tenía ganas de poner cara. %f
sociabilidad>.6 :: ¡<Eres|Es> <tú|usted>! %f
desconfianza>.6 :: Ya sé quién <eres|es>. %f
sociabilidad<.4 :: %h. %f`,
  adios: `
%A.
%A. Y cuidado con el camino.
nombre :: Hasta otra, %n.
humor>.62 :: Vuelve pronto. O tarde, pero <vuelve|vuelva>.
sociabilidad<.4 :: Bien.
rel>=3 :: %A. Y no <tardes|tarde> tanto la próxima vez.
rel>=3&noche :: %A. <Quédate|Quédese> cerca de la luz.
rel>=4&nombre :: Aquí me <tienes|tiene>, %n. Para lo que sea.
rel<0 :: Eso. Adiós.
rel<=-2 :: Y <no vuelvas|no vuelva>.
clase=comerciante :: %A. El género cambia cada mañana.
clase=guardia :: Puede seguir.
rol=anciano :: %A. Las historias se quedan aquí, esperando.
rol=sanador :: %A. Y <bebe|beba> más agua.
rol=jinete :: Buen viento.
tormenta :: <Espera|Espere> a que escampe, <hazme|hágame> caso.`,
  /* ---------- Al pasar, sin pararse a hablar ---------- */
  paso0: `
%h.
sociabilidad>.6 :: ¡%h!
clase=comerciante :: ¡Género bueno y del día!
clase=guardia :: Circulen.
desconfianza>.66 :: ¿Y ese quién es?
curiosidad>.66 :: ¿<Has|Ha> visto qué botas trae?
rol=bardo :: ♪ …y la bruma bajó, bajó… ♪
rol=campesino :: Buen día para el trigo.
rol=herrero :: Cuidado, que quema.
rol=pescador :: ¡Pescado de esta mañana!
lluvia :: ¡Vaya agua!
tormenta :: ¡A cubierto!
dragon&valentia<.45 :: ¡Un dragón! ¡Atrás!
dragon&curiosidad>.55 :: Mira qué alas…
noche :: Con cuidado, que ya es noche.`,
  paso1: `
nombre :: ¡%n!
nombre :: %h, %n.
rel>=3&nombre :: ¡%n! ¡Aquí!
rel>=3 :: ¡<Has|Ha> vuelto!
rel>=4&nombre :: ¡Mira, es %n!
rel<0 :: Ya está aquí otra vez.
rel<=-2 :: No <te acerques|se acerque>.
%h otra vez.`,
  /* ---------- Preguntas sobre su vida ---------- */
  nombre: `
Me llamo %y.
%y. %Y, si <prefieres|prefiere> el nombre entero.
sociabilidad>.6 :: %Y, para <servirte|servirle>. ¿Y <tú|usted>?
desconfianza>.66&rel<2 :: %y. Con eso basta.
humor>.64 :: %y. Mi madre añadía otras cosas cuando se enfadaba.
clase=guardia :: %Y. Guardia de %p.
clase=noble :: %Y. De la casa que <estás|está> pisando.
met :: %y, como ayer.`,
  oficio: `
Hago un poco de todo. En %p siempre falta alguien.
Lo que toque: agua, leña, recados. No sale en las canciones, pero sin eso no hay pueblo.
curiosidad>.6 :: De momento, ayudo donde puedo. Pero no pienso quedarme en eso.
rol=mercader :: Compro donde sobra y vendo donde falta. Suena fácil hasta que llueve.
rol=mercader :: Lo difícil no es vender: es cobrar.
rol=mercader&generosidad>.7 :: Vendo. O regalo. Mis cuentas dirían que es lo mismo.
rol=herrero :: Doy forma al hierro. Si te descuidas, él te la da a ti.
rol=herrero :: Clavos, herraduras, rejas. Espadas, cuando hay miedo.
rol=carpintero :: Mesas, vigas y ataúdes. Lo primero me gusta más.
rol=carpintero :: Escucho la madera. Si cruje antes de cortarla, no era para eso.
rol=guardia :: Guardo la puerta. Cuando no pasa nada es que lo hago bien.
rol=guardia :: Mirar. Contar. Volver a mirar. La gente cree que nos aburrimos.
rol=soldado :: Obedezco. Pregunta a otro por qué.
rol=campesino :: Siembro, riego, espero y me preocupo. Sobre todo lo último.
rol=campesino :: La tierra. Ella manda y yo hago como que decido.
rol=cazador :: Cazo. Aunque lo que más hago es estarme quieto.
rol=noble :: Administro. Es decir, me echan la culpa.
rol=noble&ambicion>.7 :: Mantengo el nombre de mi casa en las conversaciones que importan.
rol=consejo :: Escucho quejas y las convierto en papeles. A veces, en soluciones.
rol=anciano :: Yo ya trabajé. Ahora me acuerdo, que alguien tiene que hacerlo.
rol=guia :: Llevo gente de un sitio a otro sin que se la coma nada.
rol=viajero :: Camino. Y cuando paro, cuento lo que he visto a cambio de cena.
rol=tabernero :: Sirvo, cobro y callo. Bueno, callo poco.
rol=gobernante :: Decido. Y luego duermo mal.
rol=jinete :: Vuelo con quien me aguanta. Hoy está en la montaña, de mal humor.
rol=cornisas :: Enseño a subir paredes. A bajar aprende cada cual.
rol=monje :: Cuido la llama, barro el suelo y escucho a quien entra.
rol=monje :: Copio libros. Y rezo para no equivocarme en la última línea.
rol=sanador :: Curo lo que se deja. Lo demás lo acompaño.
rol=sanador :: Hierbas, agua limpia y paciencia. La gente viene por lo primero.
rol=erudito :: Ordeno lo que otros olvidan. Es un trabajo sin final.
rol=erudito :: Estudio dragones. Desde lejos. Tan lejos como puedo.
rol=bardo :: Canto por la cena. Si canto bien, también por el postre.
rol=bardo :: Convierto lo que pasa en algo que se pueda recordar.
rol=pescador :: Tiro la red y espero. El agua decide.
rol=minero :: Bajo a oscuras y subo a oscuras. En medio, pico.`,
  pasado: `
%b
%b No hay mucho más.
sociabilidad>.6 :: ¿De verdad <quieres|quiere> saberlo? %b
desconfianza>.66&rel<2 :: Eso es cosa mía.
desconfianza>.66&rel>=2 :: No lo cuento mucho. %b
rel>=3 :: %b <Contigo|Con usted> da gusto acordarse.`,
  meta: `
Lo que quiero es %m.
¿Yo? %M. Con eso me conformo.
ambicion>.66 :: %M. Y lo voy a conseguir.
ambicion<.36 :: Poca cosa: %m.
paciencia>.66 :: %M. Sin prisa.
desconfianza>.66&rel<1 :: ¿Y a <ti|usted> qué más <te|le> da?
humor>.66 :: %M. O que me caiga del cielo un saco de monedas. Lo que llegue antes.`,
  motivo: `
Porque %v.
Es largo de contar. Digamos que %v.
sociabilidad<.4 :: %V. Ya está.
rel>=3 :: A <ti|usted> se lo digo: %v.`,
  miedo: `
%D1. %D2.
valentia>.7 :: ¿Miedo? Poco. Bueno… %d1. %D2.
valentia<.36 :: Muchas cosas. Sobre todo %d1. %D2.
desconfianza>.66&rel<1 :: Eso no se le cuenta a alguien que acabas de conocer.
humor>.66 :: A que se acabe el pan. Y a %d1, vale.`,
  secreto: `
¿Y por qué iba a <contártelo|contárselo>?
Si lo cuento, deja de serlo.
humor>.62 :: Tengo uno muy bueno: no pienso decirlo.
rel>=2 :: Puede que otro día. Todavía no.
rel>=3 :: <Acércate|Acérquese>. %s
rel>=3&desconfianza>.6 :: Que quede entre los dos. %s
rel<0 :: ¿A <ti|usted>? Ni {loco|loca}.`,
  /* ---------- Cómo está ---------- */
  'animo-calma': `
Tirando, que no es poco.
Bien, gracias. Poca gente pregunta.
humor>.62 :: Mejor que ayer y peor que mañana, espero.
sociabilidad<.4 :: Bien.
paciencia>.66 :: Tranquilo todo. Ojalá dure.
rel>=3 :: Ahora que <has|ha> venido, mejor.`,
  'animo-alegria': `
¡Hoy bien! Es %w.
Hay días que salen solos. Será %w.
sociabilidad<.4 :: Bien. Hasta yo lo noto.`,
  'animo-preocupacion': `
Con la cabeza en otra parte. Es %w.
Inquieto todo esto. Es %w.
sociabilidad<.4 :: Regular. %W.`,
  'animo-miedo': `
No muy bien. Es %w. ¿Lo <notas|nota>?
Con el corazón en la boca, %w.
valentia>.5 :: Alerta. Es %w.`,
  'animo-enfado': `
{Enfadado|Enfadada}, si <quieres|quiere> que <te|le> diga la verdad. Es %w.
paciencia<.4 :: ¿Tú qué crees? %W.`,
  'animo-sorpresa': `
Todavía sin creérmelo. Es %w.
¡No me lo creo! Es %w.`,
  'animo-tristeza': `
He tenido días mejores. Es %w.
Con pocas ganas de hablar. Es %w.`,
  'animo-cansancio': `
{Molido|Molida}. Es %w.
Con sueño. Es %w. Pero <dime|dígame>.`,
  'animo-alivio': `
{Aliviado|Aliviada}. Es %w.
Respirando, por fin. Es %w.`,
  /* ---------- Trato: gracias, halagos, bromas ---------- */
  gracias: `
No hay de qué.
Para eso estamos.
sociabilidad<.4 :: Ya.
generosidad>.66 :: Hoy por <ti|usted>, mañana por mí.
ambicion>.7&clase=comerciante :: Las gracias no pesan, pero se agradecen.
rel>=3 :: Entre amigos no se dan las gracias.
clase=guardia :: Es mi trabajo.`,
  halago: `
Vaya. No sé qué decir.
Eso es que me <miras|mira> con buenos ojos.
humor>.62 :: <Sigue|Siga>, <sigue|siga>, que tengo un rato.
desconfianza>.62 :: ¿Qué <quieres|quiere>?
sociabilidad<.4 :: …Gracias.
clase=comerciante&ambicion>.6 :: Bonito. El precio es el mismo.
clase=noble :: Es lo que me dicen. Me alegra que <tú|usted> también lo <veas|vea>.
rel<0 :: Con eso no se arregla.`,
  chiste: `
¿Qué le dice un dragón a otro? «¿Fuego?» «No, gracias, lo estoy dejando».
Dos guardias en la puerta. «¿Qué hora es?» «La de relevarme». Llevan así desde la primavera.
Mi cuñado entró en una cueva a encontrarse a sí mismo. Volvió con un murciélago. Dice que se parecen.
Aquí el pan es tan duro que llevamos una barra a la muralla y pidieron más.
Un noble se cayó al pozo. Tardamos en sacarlo porque exigía que lo llamáramos por el título completo.
Fui a comprar niebla. Me engañaron, claro. No vi nada.
¿<Sabes|Sabe> por qué el herrero no guarda secretos? Porque todo lo suelta en caliente.
El molinero dice que su burro es más listo que él. El burro todavía no se ha pronunciado.
Una bruja me dijo que moriría de viejo. Desde entonces no dejo que nadie me diga la edad.`,
  serio: `
No estoy para bromas.
No sé ninguno. Y si lo supiera, tampoco.
clase=guardia :: Estoy de servicio.`,
  risa: `
Ja. Esa me la guardo.
¡Ja, ja! Qué malo.
humor<.36 :: No lo he pillado.
humor<.4 :: ¿Eso era gracioso?
rel>=3 :: ¡Ja, ja! No <cambies|cambie> nunca.`,
  insulto: `
Eso sobraba.
¿Perdona? <Repite|Repita> eso.
paciencia>.66 :: Haré como que no lo he oído. Una vez.
paciencia<.36 :: ¡<Fuera|Fuera> de mi vista!
humor>.66 :: Me han llamado cosas peores. Mi madre, sin ir más lejos.
valentia>.7 :: <Dilo|Dígalo> más cerca.
valentia<.36 :: No… no hacía falta.
clase=guardia :: Mide las palabras, o duermes en el calabozo.
clase=noble :: Haré que se lo hagan escribir cien veces.
rel>=3 :: Eso, viniendo de <ti|usted>, duele el doble.`,
  amenaza: `
¡Guardia!
valentia>.66 :: <Inténtalo|Inténtelo>.
valentia>.66&clase=guardia :: Un paso más y <te|le> prendo.
valentia<.4 :: Por favor. Tengo familia.
paciencia<.4 :: ¿<Tú|Usted> y cuántos más?
clase=comerciante :: La caja está vacía y la guardia, a veinte pasos.
rel>=3 :: ¿Pero qué <te|le> pasa? <Tú no eres|Usted no es> así.`,
  perdon: `
Vale. Olvidado.
Se agradece que lo <digas|diga>.
paciencia>.62 :: Todos tenemos días malos. Ya está.
paciencia<.4 :: Ya veremos.
desconfianza>.62 :: Las palabras son baratas. <Demuéstralo|Demuéstrelo>.
rel>=0&sociabilidad>.6 :: Anda, <ven|venga>. Pelillos a la mar.`,
  perdon0: `
¿Por qué? No <me has|me ha> hecho nada.
humor>.6 :: Perdonado. ¿De qué hablamos?`,
  amor: `
Eso se dice con menos prisa.
humor>.6 :: ¿Y mis suegros qué dirían?
rel>=3 :: Yo también <te|le> tengo cariño. Del bueno, del de compartir pan.
rel<1 :: Pero si no <sabes|sabe> ni cómo tomo la sopa.`,
  grosero: `
De eso no hablo.
clase=guardia :: Cuidado con esa boca.
humor>.6 :: <Lávate|Lávese> la lengua y <vuelve|vuelva>.`,
  raro: `
No sé qué es eso. Yo soy %y y me duelen los pies. Con eso me apaño.
curiosidad>.6 :: ¿Qué palabra es esa? No la había oído nunca.
rol=erudito :: No consta en ningún libro. Y he leído bastantes.
humor>.6 :: Si es una enfermedad, no la tengo. Creo.`,
  /* ---------- El mundo ---------- */
  bruma: `
Sube de noche y con tormenta. Cuando la <veas|vea> trepar, <corre|corra> cuesta arriba.
Debajo quedaron ciudades enteras. Hay quien baja a por sus cosas. No todos suben.
valentia<.4 :: No me <hagas|haga> hablar de eso, que luego no duermo.
curiosidad>.66 :: Dicen que abajo hay luces. Yo digo que alguien las enciende.
rol=anciano :: Cuando yo era {niño|niña} llegaba al tercer mojón. Ahora se lo traga antes de cenar.
rol=erudito :: No es niebla. La niebla no mata. Todavía no sabemos qué es, y eso es lo honrado de decir.
rol=minero :: Abajo del todo huele igual que la bruma. Por eso no bajamos del todo.
rol=pescador :: En el mar también la hay. Allí no hay cuesta por la que correr.`,
  dragones: `
Desde lejos, preciosos. Desde cerca no lo sé, y quiero seguir sin saberlo.
Eligen ellos. Que nadie <te|le> venda otra cosa.
valentia<.4 :: Si uno me mira, me quedo de piedra. No es valor: es que no me salen las piernas.
curiosidad>.66 :: Daría un año de sueldo por tocar una escama caliente.
rol=jinete :: No se montan. Te dejan ir encima. Es distinto y conviene acordarse.
rol=jinete&dragon :: Bonita pareja hacéis. No le <tapes|tape> la vista al girar.
rol=erudito :: Cada linaje respeta una cosa. Quien averigua cuál, vive más.
rol=campesino :: Uno se me llevó dos ovejas. Dejó la tercera. Todavía pienso en eso.
rol=cazador :: A un dragón no se le caza. Se le pide paso.
rol=anciano :: Uno me tapó el sol cuando tenía siete años. No he visto nada tan grande desde entonces.
dragon&valentia>.5 :: ¿Es <tuyo|suyo>? Perdón: ¿<eres|es> <tú|usted> suyo?
reino=ceniza :: El Fraguón ruge antes de cada temblor. Aquí dormimos con un ojo en él.`,
  fieras: `
De noche rondan. De día se esconden, que no es lo mismo que irse.
rol=cazador :: El que ves no es el problema. <Busca|Busque> al otro.
rol=campesino :: Dejan huellas en el linde. Cada semana un poco más cerca.
rol=guardia :: No entran si hay fuego. Por eso siempre hay fuego.
valentia<.4 :: Por eso no salgo después de cenar.
reino=arbol :: Al jaguar no se le corre. Se le mira y se retrocede.
reino=colmillo :: Los lobos cantan antes de bajar. Si callan, cierra la puerta.
reino=siroco :: El escorpión no persigue. Tú metes la mano donde no debes.
reino=concha :: Lo del mar no son fieras. Son avisos.`,
  clima: `
Aquí el cielo cambia de idea tres veces al día.
lluvia :: Que llueva ahora, que luego lo echamos de menos.
lluvia&rol=campesino :: Bendita agua. Que caiga, que caiga.
lluvia&humor>.6 :: Yo no me mojo. Me riego.
tormenta :: Con tormenta sube la bruma. No <te alejes|se aleje> de lo alto.
noche :: Refresca. <Arrópate|Arrópese>.
reino=colmillo :: Frío. Luego, más frío. En verano, frío con sol.
reino=siroco :: Sombra de día y fuego de noche. No hay más.
reino=ceniza :: Si el cielo está negro es buen día: la montaña respira.`,
  hora: `
Van a ser %k.
sociabilidad<.4 :: %K.
rol=monje :: Han dado %k. Lo sé porque la campana la toco yo.
humor>.62 :: %K. O eso dice mi estómago, que es más puntual que el sol.`,
  manda: `
Manda %R. %Q
desconfianza>.6 :: En los papeles, %R. En lo demás, quien puede.
clase=noble :: Gobierna %R. Con nuestro consejo, naturalmente.
clase=guardia :: %R. Y en esta puerta, yo.
humor>.62 :: %R. Aunque en mi casa manda el gato.`,
  guerra: `
De momento hay paz. La gente duerme mejor, aunque no lo diga.
clase=comerciante :: Con paz se vende poco hierro y mucho pan. Lo prefiero.
rol=anciano :: He visto tres guerras. Ninguna arregló lo que la empezó.`,
  guerra1: `
Estamos en guerra con %E. Aquí llega el ruido y se van los jóvenes.
Guerra con %E. Otra vez. Nadie se acuerda de por qué.
clase=guardia :: Con %E. Doble turno y media ración.
clase=comerciante :: Con %E. El hierro ha subido y los caminos se han vaciado.
clase=noble :: Un malentendido con %E. Un malentendido con lanzas.
rol=campesino :: Con %E. Se llevaron las mulas para el ejército.`,
  tranquilo: `
Todo tranquilo. Demasiado, si me <preguntas|pregunta>.
Nada nuevo. Que ya es noticia.
sociabilidad>.66 :: Nada… Bueno, a la del pozo le ha salido un pretendiente. Pero de mí no <has|ha> oído nada.
curiosidad>.6 :: De aquí, poco. <Cuéntame|Cuénteme> <tú|usted> algo.`,
  /* ---------- Cosas que pide o le piden ---------- */
  novende: `
Yo no vendo nada. %T
sociabilidad<.4 :: No soy tienda. %T`,
  pide0: `
Yo también tengo que comer.
generosidad>.62 :: Si tuviera, <te|le> daba. Hoy no tengo.
ambicion>.66 :: ¿Y a cambio?
rel>=2 :: Ahora mismo no llevo nada encima. Otro día.
rel<0 :: ¿A <ti|usted>? No.`,
  ayuda1: `
¿Qué <necesitas|necesita>?
<Dime|Dígame> y vemos.
valentia<.4 :: Si puedo hacerlo desde aquí, cuenta conmigo.
rel>=3 :: Lo que sea. <Dime|Dígame>.
rel<0 :: ¿Ahora sí me <conoces|conoce>?`,
  promete: `
<Te|Le> tomo la palabra.
desconfianza>.62 :: Las promesas pesan poco al hacerlas. Ya veremos.
disciplina>.66 :: Bien. Lo apunto.
sociabilidad>.62 :: ¡Hecho! <Te|Le> espero.
rel>=3 :: Lo sé. Siempre <cumples|cumple>.`,
  si: `
Bien.
De acuerdo.
curiosidad>.6 :: ¿Sí? <Cuéntame|Cuénteme> más.
sociabilidad<.4 :: Mm.`,
  no: `
Como <quieras|quiera>.
Pues no se hable más.
desconfianza>.6 :: Ya me parecía.`,
  mas: `
No hay mucho más que contar.
sociabilidad>.62 :: Uy, si <me das|me da> cuerda no paro. Mejor <pregúntame|pregúnteme>.
sociabilidad<.4 :: Ya he dicho bastante.`,
  nada: `
No sé si <te|le> he entendido.
<Perdona|Perdone>, estaba en otra cosa. ¿Cómo <dices|dice>?
curiosidad>.62 :: Eso no lo había oído nunca. <Explícamelo|Explíquemelo>.
humor>.62 :: Yo asiento con la cabeza y así quedamos bien los dos.
sociabilidad<.4 :: Ajá.
paciencia<.36 :: <Ve|Vaya> al grano.
clase=guardia :: Más claro.
rol=erudito :: ¿Puede reformularlo?
rol=anciano :: Más alto, criatura, que este oído ya se jubiló.`,
  /* ---------- Otras personas del pueblo: %u es el nombre, %t cómo la llama, %z dónde andará ---------- */
  'lazo-familia': `
%u es %t. %z
Es %t. Discutimos por todo y no sabría vivir sin esa discusión. %z
desconfianza>.62&rel<1 :: ¿Por qué <preguntas|pregunta> por mi familia?
generosidad>.6 :: %u es %t. Lo que <hagas|haga> por %u me lo <haces|hace> a mí. %z`,
  'lazo-amistad': `
%u es %t. De la gente con la que me sentaría a cenar. %z
¿%u? Buena gente. <Dile|Dígale> que <vas|va> de mi parte. %z
humor>.6 :: %u es %t. Eso sí: no <juegues|juegue> a las cartas con %u.`,
  'lazo-rivalidad': `
%u… Digamos que no compartimos mesa.
Prefiero no hablar de %u.
humor>.6 :: ¿%u? Muy buena persona. Cuando duerme.
ambicion>.6 :: %u quiere lo mismo que yo. Uno de los dos se va a quedar con las ganas.`,
  'lazo-deuda': `
%u es %t. Y yo no olvido una cuenta. %z
Lo mío con %u es de números. %z`,
  'lazo-lealtad': `
%u es %t. Con eso está dicho todo. %z
A %u no se <te|le> ocurra molestarle. %z`,
  'lazo-trabajo': `
%u es %t. Nos vemos a diario, qué remedio. %z
Con %u, lo justo del trabajo. %z`,
  'lazo-nada': `
%u, sí. Nos saludamos y poco más. %z
De %u sé lo que todo el mundo. %z
sociabilidad>.66 :: ¡Claro que conozco a %u! Aquí conozco hasta a los perros. %z
sociabilidad<.4 :: Me suena. %z`,
  'sin-familia': `
Vivo {solo|sola}. Se hace {uno|una}.
Mi familia está lejos. O yo de ella.
sociabilidad>.66 :: Familia de sangre, poca. Pero en %p me sobra gente que me riñe.`,
  nadie: `
No me suena nadie con ese nombre.
¿Quién? No, aquí no.`,
  /* ---------- Caminos y cosas ---------- */
  lejos: `
Tan lejos no he ido. <Pregunta|Pregunte> a alguien que viaje.
De eso sé el nombre y poco más.
curiosidad>.6 :: ¿%N? Ojalá lo supiera. Si <llegas|llega>, <vuelve|vuelva> a contármelo.`,
  sobra: `
De %N vamos sobrados. Aquí sale barato.
¿%N? Aquí hay hasta en la sopa.`,
  falta: `
Aquí falta %N. Si <traes|trae>, se paga bien.
%N… Hace semanas que no llega como es debido.`,
  cosa: `
¿%N? De eso hay, ni mucho ni poco.
clase=comerciante :: %N, según el día. <Mira|Mire> el puesto y lo <ves|ve>.`,
  /* ---------- Respuestas a lo que pregunta la propia persona ---------- */
  'r-origen': `
Eso queda lejos. <Descansa|Descanse> un poco, entonces.
curiosidad>.62 :: ¿Y cómo es aquello? Aquí llega poca gente de allí.
desconfianza>.62 :: Mm. Lo que <tú digas|usted diga>.
sociabilidad<.4 :: Ya.`,
  'r-nombre': `
%n. Bien, lo recordaré.
Encantad{o|a}, %n.
curiosidad>.62 :: %n… Me gusta cómo suena.
clase=guardia :: %n. Apuntado.
desconfianza>.66 :: Si <tú lo dices|usted lo dice>… %n.`,
  'r-callado': `
Como <quieras|quiera>. Cada cual con lo suyo.
desconfianza>.6 :: Quien no contesta también contesta.`,
  /* ---------- Compañía y servicios ---------- */
  viene: `
¿<Contigo|Con usted>? …Sí. <Dame|Deme> un momento, que cierro y voy.
valentia>.66 :: Ya era hora de que alguien lo pidiera.
humor>.62 :: Si me come algo, <se lo cuentas|se lo cuenta> bonito a mi familia.
sociabilidad<.4 :: Voy.
curiosidad>.66 :: ¿A ver mundo? No me lo <digas|diga> dos veces.`,
  noviene: `
Aún no nos conocemos tanto.
rel>=2 :: Me lo <has|ha> puesto difícil. Pero todavía no.
rel<0 :: ¿<Contigo|Con usted>? Antes me voy con los lobos.
valentia<.4 :: Yo ahí fuera no duro ni un día. <Déjame|Déjeme> aquí, que aquí sirvo.`,
  vuelve: `
Aquí me bajo. Ha valido la pena.
rel>=3 :: Vuelvo a casa. <Ven|Venga> a verme, ¿eh?
humor>.62 :: Mis pies votaron volver. Ganaron.`,
  comp: `
%c
sociabilidad>.62 :: ¿<Ves|Ve> eso? %c
curiosidad>.62 :: Nunca había llegado tan lejos.
valentia<.42 :: ¿Seguro que es por aquí?
humor>.62 :: Si nos perdemos, digo que fue idea <tuya|suya>.
rol=guardia :: Los flancos los llevo yo.
rol=cazador :: Aquí ha pasado algo grande. Hace poco.
rol=sanador :: <Bebe|Beba> agua. No es una sugerencia.
noche :: Mejor buscar luz.
lluvia :: Mis botas ya hacen ruido de sapo.`,
  'comp-pelea': `
¡A mí!
¡Por la espalda no!
valentia>.66 :: ¡Déjamelo!
valentia<.5 :: ¡Ay, ay, ay!`,
  'comp-mal': `
Eso no ha estado bien.
disciplina>.6 :: No he venido para ver esto.`,
  'comp-herido': `
Necesito… parar un momento.
valentia>.66 :: No es nada. Es… algo.`,
  /* ---------- Peligro ---------- */
  huye: `
¡Corred!
¡A casa, a casa!
valentia<.4 :: ¡Socorro!
rol=anciano :: ¡Las puertas! ¡Cerrad las puertas!`,
  defiende: `
¡A las armas!
clase=guardia :: ¡Todos dentro! ¡Yo me ocupo!
rol=herrero :: ¡Venid, que estoy en caliente!`,
  calma2: `
¿Ya? ¿Ya se ha ido?
valentia>.6 :: Se acabó. Podéis salir.
sociabilidad>.6 :: ¿Estáis bien? ¿Todos?`,
};
/** Hechos contados por otros: van detrás de «que» o de «cómo». */
export const HECHO = {
  encargo: '<cumpliste|cumplió> el encargo de %s', pueblo: '<arreglaste|arregló> lo de «%N» en %l', defensa: '<defendiste|defendió> %l cuando más falta hacía', fieras: '<acabaste|acabó> con %q cerca de %l', regalo: 'le <regalaste|regaló> %N a %s', promesa: '<cumpliste|cumplió> lo que le <prometiste|prometió> a %s', falta: '<dejaste|dejó> a %s esperando',
  insulto: '<insultaste|insultó> a %s', amenaza: '<amenazaste|amenazó> a %s', golpe: 'le <pegaste|pegó> a %s', dragon: '<te|le> ha elegido un dragón', casa: '<te has|se ha> quedado con %N', poblacion: 'ahora <mandas|manda> en %N', corona: '<llevas|lleva> la corona de %N', cueva: '<llegaste|llegó> al fondo de %N y <volviste|volvió>', circuito: '<acabaste|acabó> el circuito de Faro', caida: '<te caíste|se cayó> desde lo alto', ataque: '%N entraron en %l',
};
/** Lo mismo, contado por quien lo vivió a los suyos: «me contó mi hermano que le ayudaste». */
export const LE = { encargo: 'le <cumpliste|cumplió> un encargo', regalo: 'le <regalaste|regaló> %N', promesa: '<cumpliste|cumplió> lo que le <prometiste|prometió>', falta: 'le <dejaste|dejó> esperando', insulto: 'le <insultaste|insultó>', amenaza: 'le <amenazaste|amenazó>', golpe: 'le <pegaste|pegó>' };
/** Hechos que le pasaron a quien habla. */
export const MIO = {
  encargo: ['No se me olvida que <cumpliste|cumplió> cuando <te|le> pedí ayuda.', 'Lo que <hiciste|hizo> por mí no lo hace cualquiera.'], regalo: ['Me <trajiste|trajo> %N. No hacía falta, y aun así.', 'El día que me <trajiste|trajo> %N me <arreglaste|arregló> la semana.'], promesa: ['<Dijiste|Dijo> que lo <harías|haría> y lo <has|ha> hecho. Eso vale mucho.'], falta: ['Me <dijiste|dijo> una cosa y <hiciste|hizo> otra.', '<Te|Le> estuve esperando.'],
  disculpa: ['<Pediste|Pidió> perdón. Lo tengo en cuenta.'], compra: ['<Eres|Es> de buena compra. Se agradece.'], venta: ['Lo último que me <trajiste|trajo> voló en una mañana.'], insulto: ['Lo que me <dijiste|dijo> no se me ha pasado.'], amenaza: ['Me <amenazaste|amenazó>. ¿Y ahora <vienes|viene> de buenas?'], golpe: ['Me <pegaste|pegó>. No <te|se> <acerques|acerque> más.'],
};
export const FRASES = {};
for (const k in T) FRASES[k] = T[k].trim().split('\n').map((l, i) => { const j = l.indexOf(' :: '), c = j < 0 ? '' : l.slice(0, j); return { i, k, c: c ? c.split('&') : [], t: j < 0 ? l : l.slice(j + 4) }; });
export const total = Object.values(FRASES).reduce((a, l) => a + l.length, 0);
