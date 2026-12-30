/* Reinos del mundo: quién manda, qué quieren, de qué viven y con quién se llevan.
   Son solo datos; la vida diaria (precios, guerras, impuestos) se calcula en corona.js. */
const v = (r, g, b) => [r, g, b];
export const REALMS = {
  faro: {
    n: 'Reino de Faro', art: 'el Reino de Faro', motto: 'Donde la luz vence a la bruma', say: 'Un reino de laderas y trigales que vive a la sombra de su faro y no olvida quién lo encendió.', c1: v(0.75, 0.06, 0.05), c2: v(1.9, 1.25, 0.34), hex: '#8c1f1a', sym: 'faro', cap: 'castroalto', rule: 'Monarquía con consejo', title: ['reina', 'rey'], ruler: 'Aldara de Castroalto', sex: 0, econ: 'Trigo, piedra y escuela de jinetes', sells: ['trigo', 'piedra'], wants: ['hierro', 'especias'],
    factions: [['Consejo de la Lente', 'Guardan el faro y quieren cerrar los pasos a quien no jure por la luz.'], ['Gremio de Canteros', 'Levantaron las murallas y cobran cada piedra.'], ['Jinetes del Alba', 'Vuelan sin pedir permiso. El pueblo los quiere; la corte, menos.']], now: 'La reina no tiene heredero y el Consejo ya hace cuentas.', regions: ['laderas', 'bosque'],
  },
  arbol: {
    n: 'Reino del Gran Árbol', art: 'el Reino del Gran Árbol', motto: 'Las raíces recuerdan', say: 'Una ciudad colgada de un árbol inmenso, rodeada de aldeas que siguen esperando a quien ocupe el trono.', c1: v(0.1, 0.32, 0.12), c2: v(1.5, 0.75, 0.32), hex: '#2f5a2e', sym: 'arbol', cap: 'reino', rule: 'Consejo de Raíces, con el trono vacío', title: ['guardiana', 'guardián'], ruler: 'Trono vacante', sex: 0, econ: 'Medicinas, madera noble y miel', sells: ['hierbas', 'madera'], wants: ['trigo', 'hierro'],
    factions: [['Las Raíces', 'Las personas más mayores. Quieren que nada cambie.'], ['Los Brotes', 'La gente joven. Quieren comerciar con el Siroco.'], ['Los Callados', 'Viven en el agua negra y saben cosas del Fondo.']], now: 'El trono lleva nueve inviernos vacío. Quien lo ocupe tendrá que ganárselo.', regions: ['selva', 'pantano'],
  },
  siroco: {
    n: 'Liga del Siroco', art: 'la Liga del Siroco', motto: 'El oro va donde sopla el viento', say: 'Mercaderes que levantaron una ciudad junto a un oasis y ponen precio a todo, también a la paz.', c1: v(0.95, 0.5, 0.1), c2: v(0.16, 0.4, 0.9), hex: '#b8742a', sym: 'sol', cap: 'siroco', rule: 'Liga de casas mercantes', title: ['decana', 'decano'], ruler: 'Yamal ibn Safra', sex: 1, econ: 'Especias, vidrio y caravanas', sells: ['especias', 'cristal'], wants: ['madera', 'pescado'],
    factions: [['Casa Safra', 'Controla el agua del oasis.'], ['Casa Berro', 'Controla las caravanas y presta dinero a reyes.'], ['Los Sin Sombra', 'Gente del desierto a la que nadie preguntó por la ciudad.']], now: 'El oasis baja un dedo cada año y las casas lo ocultan.', regions: ['desierto', 'sabana'],
  },
  colmillo: {
    n: 'Clanes del Colmillo', art: 'los Clanes del Colmillo', motto: 'Quien guarda el fuego, manda', say: 'Clanes de montaña que eligen a quien manda alrededor del fuego y lo echan si deja que se apague.', c1: v(0.26, 0.36, 0.5), c2: v(1.7, 1.75, 1.8), hex: '#4a6076', sym: 'colmillo', cap: 'colmillo', rule: 'Jefatura elegida por los clanes', title: ['jefa', 'jefe'], ruler: 'Brenna Tres Inviernos', sex: 0, econ: 'Pieles, hierro frío y guerreros', sells: ['pieles', 'hierro'], wants: ['trigo', 'hierbas'],
    factions: [['Clan del Oso', 'Los más numerosos. No perdonan una deuda.'], ['Clan del Cuervo', 'Leen el tiempo y los dragones.'], ['Los Sin Fuego', 'Expulsados que viven en el glaciar.']], now: 'El invierno se alarga y los clanes miran hacia el sur.', regions: ['nieve'],
  },
  ceniza: {
    n: 'Señorío de la Ceniza', art: 'el Señorío de la Ceniza', motto: 'Del fuego sale el filo', say: 'Un gremio de herreros que gobierna bajo un volcán y forja las armas de todos los demás.', c1: v(0.09, 0.08, 0.09), c2: v(1.9, 0.62, 0.12), hex: '#3a2f2c', sym: 'martillo', cap: 'ceniza', rule: 'Gobierno del Gran Gremio', title: ['maestra mayor', 'maestro mayor'], ruler: 'Odón Yunque Negro', sex: 1, econ: 'Hierro, acero y carbón', sells: ['hierro', 'acero'], wants: ['trigo', 'pescado'],
    factions: [['Gran Gremio', 'Fija el precio de cada espada.'], ['Las Minas Hondas', 'Quienes bajan. Cada vez vuelven menos.'], ['Hijos del Fraguón', 'Creen que el volcán tiene dueño, y que ruge.']], now: 'La montaña tiembla más de lo normal y nadie quiere parar las fraguas.', regions: ['volcan'],
  },
  concha: {
    n: 'Ciudad libre de Concha', art: 'la Ciudad libre de Concha', motto: 'La marea trae, la marea cobra', say: 'Un puerto blanco sin rey: mandan las capitanías, y cada barco es un voto.', c1: v(0.08, 0.5, 0.52), c2: v(1.75, 1.75, 1.7), hex: '#1f6f73', sym: 'concha', cap: 'concha', rule: 'República de capitanes', title: ['capitana mayor', 'capitán mayor'], ruler: 'Marea Lonzo', sex: 0, econ: 'Pesca, sal y astilleros', sells: ['pescado', 'sal'], wants: ['madera', 'hierro'],
    factions: [['Las Siete Quillas', 'Los barcos grandes. Deciden casi todo.'], ['Cofradía de la Red', 'Quienes pescan. Son más y tienen menos.'], ['Los de la Niebla', 'Contrabando. Todo el mundo sabe quiénes son.']], now: 'Algo hunde barcos de noche y las capitanías se culpan entre sí.', regions: ['costa'],
  },
};
export const REGIONS = {
  laderas: { n: 'Laderas de Faro', say: 'Prados altos, trigo y muralla. Se ve venir la bruma con horas de ventaja.' }, bosque: { n: 'Bosque de los Ciervos', say: 'Robles, niebla baja y leñadores que no entran de noche.' }, selva: { n: 'Selva Honda', say: 'Árboles que tapan el sol. Aquí todo respira.' }, pantano: { n: 'Aguas Negras', say: 'Casas sobre patas y agua que no hace ruido.' }, desierto: { n: 'Desierto de los Huesos', say: 'Costillas de gigantes, arena y un solo oasis.' }, sabana: { n: 'Llano del Viento', say: 'Hierba hasta el horizonte y manadas que hacen temblar el suelo.' }, nieve: { n: 'Corona Blanca', say: 'Picos de hielo. Quien se para, se queda.' }, volcan: { n: 'La Forja', say: 'Ceniza, ríos de fuego y chimeneas que no descansan.' }, costa: { n: 'Costa de Sal', say: 'Viento, redes y faros. Más allá no hay mapas.' },
};
export const realmOf = (p) => REALMS[p?.realm] || null;
