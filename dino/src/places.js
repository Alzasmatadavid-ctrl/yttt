/* El mapa: zonas, lugares, ríos y sendas. Norte = z positiva; oeste = x positiva. Medidas en metros. */

/** Zonas del mundo. `r` = lo que se extiende; `rain` = qué cae del cielo cuando hace malo. */
export const BIOMES = [
  { id: 'selva', name: 'Selva Honda', x: 60, z: -60, r: 1150, color: '#2f6b34', rain: 'rain' },
  { id: 'sabana', name: 'Llano del Viento', x: -1850, z: 60, r: 880, color: '#b89a4a', rain: 'rain' },
  { id: 'desierto', name: 'Desierto de los Huesos', x: -1500, z: -1750, r: 950, color: '#d9b173', rain: 'sand' },
  { id: 'pantano', name: 'Pantano de la Niebla', x: 1550, z: -1450, r: 900, color: '#4f6148', rain: 'rain' },
  { id: 'nieve', name: 'Corona Blanca', x: 150, z: 2200, r: 940, color: '#e4ecf2', rain: 'snow' },
  { id: 'volcan', name: 'La Forja', x: 1850, z: 1250, r: 850, color: '#4a3f3d', rain: 'ash' },
  { id: 'bosque', name: 'Bosque de los Ciervos', x: -1500, z: 1500, r: 900, color: '#4f7a3e', rain: 'rain' },
  { id: 'laderas', name: 'Laderas de Faro', x: 60, z: 640, r: 640, color: '#728f4c', rain: 'rain' },
  { id: 'costa', name: 'Costa de Sal', x: 0, z: 9999, r: 1, color: '#e6d3a0', rain: 'rain' }, // la orilla del mar, en todo el borde
];

/** Terreno que se aplana. `r` = radio llano. */
export const PLACES = [
  { id: 'faro', kind: 'faro', name: 'Faro Mayor', x: 150, z: 775, r: 50, face: Math.PI },
  { id: 'mirador', kind: 'mirador', name: 'Mirador del Tajo', x: 20, z: 470, r: 20 },
  { id: 'vereda', kind: 'aldea', style: 'troncos', name: 'Aldea Vereda', x: 262, z: 420, r: 30 },
  { id: 'peña', kind: 'guarida', name: 'Peña Vieja', x: -205, z: 566, r: 26 },
  { id: 'reino', kind: 'reino', name: 'Reino del Gran Árbol', x: 118, z: -8, r: 34 },
  { id: 'ceiba', kind: 'aldea', style: 'maloca', name: 'Aldea Ceiba', x: -330, z: -300, r: 34 },
  { id: 'igapo', kind: 'aldea', style: 'palafito', name: 'Poblado Igapó', x: 1330, z: -1210, r: 32 },
  { id: 'baobab', kind: 'aldea', style: 'ronda', name: 'Aldea Baobab', x: -1690, z: 300, r: 34 },
  { id: 'siroco', kind: 'aldea', style: 'adobe', name: 'Oasis Siroco', x: -1430, z: -1560, r: 32 },
  { id: 'colmillo', kind: 'aldea', style: 'pieles', name: 'Refugio Colmillo', x: 330, z: 1610, r: 32 },
  { id: 'roble', kind: 'aldea', style: 'troncos', name: 'Fuerte Roble', x: -1330, z: 1230, r: 34 },
  { id: 'concha', kind: 'aldea', style: 'palafito', name: 'Puerto Concha', x: 2330, z: -330, r: 32 },
  { id: 'ceniza', kind: 'aldea', style: 'troncos', name: 'Campamento Ceniza', x: 1290, z: 760, r: 30 },

  { id: 'c-murcielagos', kind: 'cueva', name: 'Cueva de los Murciélagos', x: 250, z: -330, r: 13, face: 0.3, seed: 1 },
  { id: 'c-jaguar', kind: 'cueva', name: 'Gruta del Jaguar', x: -560, z: 560, r: 13, face: 3.6, seed: 2, egg: 'crononauta' },
  { id: 'c-cristal', kind: 'cueva', name: 'Cueva de Cristal', x: -1130, z: 1760, r: 13, face: 2.6, seed: 3, egg: 'astronauta' },
  { id: 'c-helada', kind: 'cueva', name: 'Grieta Helada', x: -330, z: 2010, r: 13, face: 3.3, seed: 4, egg: 'explorador' },
  { id: 'c-volcan', kind: 'cueva', name: 'Boca del Volcán', x: 1390, z: 1370, r: 13, face: 1.2, seed: 5, egg: 'cientifica' },
  { id: 'c-cienaga', kind: 'cueva', name: 'Cueva de la Ciénaga', x: 1830, z: -930, r: 13, face: 1.9, seed: 6, egg: 'pirata' },
  { id: 'c-tumba', kind: 'cueva', name: 'Tumba de Arena', x: -1090, z: -2010, r: 13, face: 0.4, seed: 7, egg: 'legionario' },
  { id: 'c-mina', kind: 'cueva', name: 'Mina Perdida', x: -2060, z: -720, r: 13, face: 0.9, seed: 8, egg: 'ochentas' },
  { id: 'c-eco', kind: 'cueva', name: 'Cueva del Eco', x: -1190, z: -430, r: 13, face: 4.6, seed: 9 },
  { id: 'c-marea', kind: 'cueva', name: 'Gruta de la Marea', x: 430, z: -1530, r: 13, face: 0.1, seed: 10, egg: 'creador' },
  { id: 'c-trueno', kind: 'cueva', name: 'Cueva del Trueno', x: 860, z: 1930, r: 13, face: 3.4, seed: 11 },
  { id: 'c-entrenador', kind: 'cueva', name: 'Madriguera del Oso', x: 760, z: 210, r: 13, face: 5.2, seed: 12, egg: 'entrenador' },
];

/** Ríos: puntos por los que pasan, de la montaña al mar. */
export const RIVERS = [
  [[-820, 2050], [-700, 1560], [-930, 1080], [-560, 760], [-380, 330], [-60, 96], [330, 150], [640, -130], [830, -560], [1240, -960], [1530, -1430], [2050, -1850], [2750, -2450]],
  [[1240, 1130], [900, 760], [560, 470], [330, 150]],
  [[-380, 330], [-900, 190], [-1350, -120], [-1880, -60], [-2350, -260], [-3000, -330]],
  [[-930, 1080], [-1450, 1010], [-1950, 1650], [-2450, 2200], [-2900, 2700]],
];
export const LAKES = [
  { x: 700, z: 960, r: 80 }, { x: -1490, z: -1660, r: 44 }, { x: 1560, z: -1500, r: 120 }, { x: -1880, z: -60, r: 60 }, { x: -60, z: 1690, r: 55 }, { x: -650, z: -900, r: 70 },
];

const at = (id) => { const p = PLACES.find((q) => q.id === id); return [p.x, p.z]; };
/** Sendas que unen los lugares. */
export const TRAILS = [
  [at('mirador'), [6, 530], [8, 572]], [[14, 708], [52, 742], at('faro')],
  [at('mirador'), [120, 440], at('vereda')], [at('mirador'), [-90, 480], [-190, 420]],
  [at('faro'), [52, 880], [28, 1010], [60, 1120], [230, 1380], at('colmillo'), [240, 1830], [-60, 1930], at('c-helada')],
  [[0, 0], [60, -12], at('reino')],
  [[0, 0], [20, -110], [-90, -210], at('ceiba'), [-620, -420], [-890, -400], at('c-eco'), [-1350, -250], [-1560, 60], at('baobab')],
  [[20, -110], [150, -220], at('c-murcielagos'), [330, -520], [300, -900], [390, -1250], at('c-marea')],
  [at('c-eco'), [-1290, -800], [-1380, -1190], at('siroco'), [-1300, -1790], at('c-tumba')],
  [[-1290, -800], [-1690, -790], at('c-mina')],
  [[0, 0], [-30, 210], [-190, 420], [-330, 560], at('c-jaguar'), [-740, 860], [-860, 1230], at('roble'), [-1270, 1500], at('c-cristal')],
  [at('colmillo'), [560, 1780], at('c-trueno')],
  [at('reino'), [330, 20], [560, 110], at('c-entrenador'), [990, 480], at('ceniza'), [1330, 1060], at('c-volcan')],
  [at('c-entrenador'), [1130, 90], [1560, -160], [1980, -250], at('concha')],
  [[330, -520], [720, -760], [1030, -1130], at('igapo'), [1590, -1060], at('c-cienaga')],
];
export const VOLCANO = { x: 1980, z: 1480, r: 640, h: 330, crater: 74 };
/** Cordilleras: por dónde pasan, cuánto suben y lo anchas que son. */
export const RANGES = [
  { h: 235, w: 250, pts: [[90, 850], [300, 905], [455, 1130], [400, 1400]] },
  { h: 250, w: 270, pts: [[-1010, 590], [-1400, 640], [-1850, 730], [-2350, 640]] },
  { h: 190, w: 220, pts: [[-2140, -900], [-2260, -1400], [-1980, -1880]] },
  { h: 210, w: 215, pts: [[1160, -330], [1500, -560], [1980, -650]] },
  { h: 230, w: 235, pts: [[-1020, -800], [-840, -1240], [-960, -1660]] },
  { h: 260, w: 300, pts: [[-420, 2230], [100, 2330], [620, 2260], [1010, 2130]] },
  { h: 200, w: 210, pts: [[430, -330], [560, -760], [470, -1050]] },
];
/** El Fondo: cañones cuyo suelo queda bajo la bruma. En los extremos la bajada es suave. */
export const FONDO = [
  [[-470, 905], [-330, 850], [-200, 752], [10, 640], [200, 606], [360, 566], [476, 640]],
  [[-60, -520], [-180, -900], [-60, -1250], [-260, -1600], [-620, -1840], [-740, -2240]],
  [[1240, 300], [1480, 420], [1760, 330], [2050, 140], [2430, 300]],
  [[-1790, 1960], [-1490, 2090], [-1340, 2350], [-1010, 2540]],
];
/** Puentes: de orilla a orilla. */
export const BRIDGES = [
  { a: [8, 574], b: [14, 706], w: 2.6, kind: 'piedra', name: 'Puente del Tajo' },
  { a: [-62, 176], b: [-46, 122], w: 2, kind: 'madera' }, { a: [-190, 238], b: [-226, 198], w: 2, kind: 'madera' },
];
/** Las Altas: islas de roca sobre las nubes. `y` = altura del suelo; `r` = radio. */
export const ALTAS = [
  { x: 160, z: 1330, y: 356, r: 80, name: 'Umbral' }, { x: -130, z: 1500, y: 398, r: 54, name: 'Aguja' }, { x: 440, z: 1560, y: 414, r: 98, name: 'Nidal' }, { x: 100, z: 1760, y: 452, r: 66, name: 'Corona' },
  { x: 730, z: 1370, y: 376, r: 48, name: 'Percha' }, { x: -400, z: 1270, y: 366, r: 40, name: 'Colmena' }, { x: 690, z: 1830, y: 474, r: 60, name: 'Trueno' }, { x: -70, z: 1130, y: 340, r: 30, name: 'Peldaño' },
  { x: 330, z: 1330, y: 344, r: 17 }, { x: 20, z: 1610, y: 420, r: 15 }, { x: 590, z: 1470, y: 402, r: 19 }, { x: 290, z: 1740, y: 440, r: 21 }, { x: -270, z: 1390, y: 384, r: 13 }, { x: 560, z: 1720, y: 446, r: 14 },
];
/** Ciudades perdidas en el lecho de los cañones, bajo la bruma. */
export const RUINS = [{ id: 'r-tajo', x: -200, z: 752, face: 1.1 }, { id: 'r-umbral', x: 360, z: 566, face: 1.4 }, { id: 'r-honda', x: -180, z: -900, face: 0.1 }, { id: 'r-sur', x: -260, z: -1600, face: 0.6 }, { id: 'r-este', x: 1760, z: 330, face: 1.7 }, { id: 'r-norte', x: -1490, z: 2090, face: 1.3 }];
export const CLOUDS = 305; // altura de la capa de nubes
export const START = [20, 470];
