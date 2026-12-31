import { Color } from 'three';
import { clamp } from './math.js';
import { HAIRS, OLD_HAIR } from './pelo.js';

/* Aspecto de una persona: rasgos, peinados, colores y prendas posibles, y la limpieza de lo que llega de fuera.
   Solo datos: lo usan el creador, los vecinos, las partidas guardadas, la conexión y las pruebas. */
/** Deslizadores por apartado: [clave, nombre]. Van de -1 a 1. */
export const SLIDERS = {
  Cabeza: [['headSize', 'Tamaño'], ['headWidth', 'Anchura'], ['headDepth', 'Fondo'], ['headHeight', 'Altura'], ['headShape', 'Ovalada / cuadrada'], ['headFat', 'Relleno'], ['forehead', 'Frente'], ['neckSize', 'Grosor del cuello'], ['neckLength', 'Largo del cuello']],
  Cara: [['eyeSize', 'Tamaño de ojos'], ['eyeHeight', 'Altura de ojos'], ['eyeDist', 'Separación de ojos'], ['eyeTilt', 'Inclinación de ojos'], ['eyeOpen', 'Apertura de ojos'], ['browHeight', 'Altura de cejas'], ['browAngle', 'Ángulo de cejas'], ['noseSize', 'Tamaño de nariz'], ['noseWidth', 'Anchura de nariz'], ['noseHump', 'Puente de la nariz'], ['nosePoint', 'Punta de la nariz'], ['mouthWidth', 'Anchura de boca'], ['mouthHeight', 'Altura de boca'], ['lips', 'Labios'], ['smile', 'Sonrisa'], ['cheekbones', 'Pómulos'], ['cheeks', 'Mejillas'], ['jaw', 'Mandíbula'], ['chinWidth', 'Anchura de barbilla'], ['chinHeight', 'Altura de barbilla'], ['chinOut', 'Barbilla saliente'], ['earSize', 'Tamaño de orejas'], ['earOut', 'Orejas abiertas'], ['earPoint', 'Orejas de punta', 0]],
  Torso: [['chest', 'Pecho'], ['shoulders', 'Hombros'], ['back', 'Dorsales'], ['vshape', 'Forma de V'], ['torsoWidth', 'Anchura'], ['torsoHeight', 'Altura'], ['torsoDepth', 'Fondo'], ['waist', 'Cintura'], ['belly', 'Barriga'], ['hip', 'Cadera'], ['glutes', 'Glúteos']],
  Brazos: [['armLength', 'Largo'], ['deltoid', 'Hombro redondo'], ['upperArm', 'Brazo'], ['lowerArm', 'Antebrazo'], ['hand', 'Manos']],
  Piernas: [['legLength', 'Largo'], ['thigh', 'Muslos'], ['calf', 'Gemelos'], ['foot', 'Pies']],
};
/** Generales, de 0 a 1. */
export const BASICS = [['height', 'Estatura'], ['muscle', 'Músculo'], ['weight', 'Peso'], ['ideal', 'Proporción atlética'], ['age', 'Edad']];
export { HAIRS };
export const BEARDS = [['none', 'Sin barba'], ['stubble', 'De tres días'], ['short', 'Corta'], ['long', 'Larga']];
export const PAINTS = [['none', 'Nada'], ['war', 'Rayas de guerra'], ['tribal', 'Tribal'], ['arms', 'Brazos'], ['full', 'Cuerpo entero']];
export const SKINS = ['#f6d7c3', '#eec1a2', '#dba382', '#c98d66', '#a96d48', '#83502f', '#5d3621', '#3c2317', '#8fae7a', '#7f9fc4'];
export const HAIRC = ['#17110e', '#3a2417', '#6b4426', '#a8733c', '#d9b26a', '#efe0b4', '#8c2f16', '#c9552a', '#9aa0a6', '#f1f1ee', '#2b5fae', '#a83a7c', '#3c8f4e'];
export const EYEC = ['#4a2b16', '#7a5128', '#6d7f3a', '#3f7a52', '#3b78a8', '#7fb0d0', '#8a939b', '#c9a23a', '#a82a2a', '#7a4fb0'];
export const CLOTHC = ['#463729', '#303136', '#5a4028', '#7a5a38', '#a88a5c', '#d8cbb0', '#4d5a33', '#2f4a3a', '#2c4566', '#1f2a3c', '#6e2420', '#8a4a1c', '#5a3a5e', '#8b8f94', '#26272b', '#141416', '#8a683c'];
/** Prendas por sitio: [nombre, [[clave, nombre], …]]. */
export const SLOTS = {
  torso: ['Torso', [['none', 'Nada'], ['shirt', 'Camisa'], ['blouse', 'Blusa'], ['cloth', 'Túnica'], ['leather', 'Coleto de cuero'], ['dress', 'Vestido'], ['robe', 'Hábito'], ['fur', 'Pieles'], ['mail', 'Cota de malla'], ['plate', 'Coraza']]],
  over: ['Encima', [['none', 'Nada'], ['coat', 'Abrigo largo'], ['vest', 'Chaleco'], ['tabard', 'Sobrevesta'], ['apron', 'Delantal'], ['smith', 'Mandil de cuero']]],
  legs: ['Piernas', [['none', 'Nada'], ['cloth', 'Pantalón'], ['leather', 'Cuero'], ['skirt', 'Falda larga'], ['kilt', 'Faldellín'], ['fur', 'Pieles'], ['plate', 'Grebas']]],
  belt: ['Cinturón', [['none', 'Nada'], ['simple', 'Sencillo'], ['double', 'Doble con bolsas'], ['rope', 'Cuerda'], ['sash', 'Faja']]],
  strap: ['Cruzado', [['none', 'Nada'], ['strap', 'Correa'], ['sword', 'Espada a la espalda'], ['quiver', 'Carcaj'], ['satchel', 'Zurrón']]],
  shoulders: ['Hombros', [['none', 'Nada'], ['mantle', 'Esclavina'], ['leather', 'Hombreras de cuero'], ['fur', 'Pieles'], ['plate', 'Hombreras de acero']]],
  neck: ['Cuello', [['none', 'Nada'], ['hood', 'Capucha caída'], ['scarf', 'Pañuelo'], ['pendant', 'Colgante']]],
  hands: ['Manos', [['none', 'Nada'], ['wraps', 'Vendas'], ['mitts', 'Guantes sin dedos'], ['bracers', 'Brazales'], ['gloves', 'Guantes'], ['plate', 'Guanteletes']]],
  feet: ['Pies', [['none', 'Descalzo'], ['shoes', 'Zapatos'], ['boots', 'Botas'], ['tall', 'Botas altas'], ['fur', 'Botas de piel'], ['plate', 'Escarpes']]],
  head: ['Cabeza', [['none', 'Nada'], ['hood', 'Capucha'], ['hat', 'Sombrero'], ['kerchief', 'Pañuelo'], ['helmet', 'Yelmo'], ['skull', 'Calavera'], ['crown', 'Corona'], ['feathers', 'Plumas']]],
  back: ['Espalda', [['none', 'Nada'], ['cape', 'Capa'], ['pack', 'Mochila']]],
};
/** Ropa de otras épocas: se consigue encontrando a los viajeros del tiempo. */
export const SUITS = { work: 'Mono de mecánico', casual: 'Vaqueros y camisa', casualF: 'Vaqueros y top', sport: 'Ropa deportiva' };
export const BARE = Object.freeze({ ...Object.fromEntries(Object.keys(SLOTS).map((k) => [k, 'none'])), suit: 'none', shoes: false });
const RIDER = { ...BARE, torso: 'shirt', over: 'coat', legs: 'leather', belt: 'double', strap: 'sword', shoulders: 'mantle', neck: 'hood', hands: 'bracers', feet: 'tall', back: 'cape' };

export function defaultLook(sex = 1) {
  const s = {}, m = sex > 0.5; for (const g of Object.values(SLIDERS)) for (const [k] of g) s[k] = 0; if (m) Object.assign(s, { jaw: 0.3, cheekbones: 0.3, noseHump: -0.1, browAngle: -0.1, chinOut: 0.15, neckSize: 0.1 }); else Object.assign(s, { cheekbones: 0.25, lips: 0.2, eyeSize: 0.15, noseSize: -0.15 });
  return { sex, height: m ? 0.56 : 0.5, muscle: m ? 0.6 : 0.52, weight: 0.4, ideal: 0.75, age: 0.06, race: [0.02, 0.08, 0.9], s, skin: '#e2b193', hair: m ? 'revuelto' : 'trenza', hairc: '#17110e', brow: 1, beard: 'none', eye: '#4a2b16', paint: 'none', paintc: '#7a2320', under: '#6f6a5e', lipc: 0, wear: { ...RIDER }, c1: '#463729', c2: '#2c2c30', c3: '#303136', c4: '#8a683c', c5: '#2f2e30' };
}
const HEX = /^#[0-9a-f]{6}$/i, has = (l, v, d) => (l.some(([k]) => k === v) ? v : d), num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
/** Ropa de partidas anteriores, puesta al día. */
function renew(w) { if (!w || typeof w !== 'object') return { ...RIDER }; if ('over' in w || 'strap' in w) return w; if (w.torso === 'leather' && w.back === 'cape') return { ...RIDER, head: w.head, suit: w.suit, shoes: w.shoes }; const t = w.torso, any = ['cloth', 'leather', 'fur', 'plate'].includes(t); return { ...w, torso: t === 'leaves' ? 'cloth' : t, legs: w.legs === 'leaves' ? 'cloth' : w.legs, over: 'none', belt: any ? (t === 'plate' ? 'double' : 'simple') : 'none', strap: w.back === 'quiver' ? 'quiver' : 'none', back: w.back === 'quiver' ? 'none' : w.back, shoulders: { leather: 'leather', plate: 'plate', fur: 'fur' }[t] || 'none', neck: 'none' }; }
/** Limpia un aspecto que venga de fuera (partida guardada u otra persona). */
export function cleanLook(q) {
  const d = defaultLook(num(q?.sex, 0, 1, 1)); if (!q || typeof q !== 'object') return d;
  for (const [k] of BASICS) d[k] = num(q[k], 0, 1, d[k]);
  if (Array.isArray(q.race)) d.race = d.race.map((v, i) => num(q.race[i], 0, 1, v));
  for (const k in d.s) d.s[k] = num(q.s?.[k], -1, 1, 0);
  for (const k of ['skin', 'hairc', 'eye', 'paintc', 'under', 'c1', 'c2', 'c3', 'c4', 'c5']) if (HEX.test(q[k])) d[k] = q[k]; if (!HEX.test(q.c5) && HEX.test(q.c2)) d.c5 = '#' + new Color(q.c2).multiplyScalar(0.72).getHexString(); if (!HEX.test(q.c3) && HEX.test(q.c1)) d.c3 = q.c1;
  d.hair = has(HAIRS, OLD_HAIR[q.hair] || q.hair, d.hair); d.beard = has(BEARDS, q.beard, 'none'); d.paint = has(PAINTS, q.paint, 'none'); d.brow = num(q.brow, 0, 3, 1) | 0; d.lipc = num(q.lipc, 0, 1, 0);
  const w = renew(q.wear); for (const k in SLOTS) d.wear[k] = has(SLOTS[k][1], w[k], 'none'); d.wear.suit = Object.hasOwn(SUITS, w.suit) ? w.suit : 'none'; d.wear.shoes = !!w.shoes;
  return d;
}
export function randomLook(r = Math.random, sex = r() < 0.5 ? 0 : 1) {
  const d = defaultLook(sex), pick = (l) => l[(r() * l.length) | 0];
  d.height = 0.3 + r() * 0.45; d.muscle = 0.35 + r() * 0.6; d.weight = 0.25 + r() * 0.5; d.ideal = 0.4 + r() * 0.5; d.age = r() * r() * 0.9;
  const a = r(), b = r(), c = r(), t = a + b + c; d.race = [a / t, b / t, c / t];
  for (const k in d.s) d.s[k] = +((r() + r() + r() - 1.5) * 0.45).toFixed(2); d.s.earPoint = 0; d.s.belly = Math.min(0.1, d.s.belly);
  d.skin = SKINS[(r() * 8) | 0]; d.hairc = HAIRC[(r() * 10) | 0]; d.eye = pick(EYEC.slice(0, 7)); d.brow = (r() * 4) | 0;
  d.hair = sex > 0.5 ? pick(['buzz', 'corto', 'corto', 'lateral', 'revuelto', 'revuelto', 'atras', 'rizado', 'cresta', 'none', 'afro']) : pick(['media', 'melena', 'melena', 'coleta', 'trenza', 'mono', 'rizado', 'afro']); d.beard = sex > 0.5 ? pick(BEARDS)[0] : 'none';
  return d;
}

