export const ITEMS = { wood: 'madera', stone: 'piedra', fiber: 'fibra', berry: 'bayas', meat: 'carne', egg: 'huevos', dart: 'dardos', kibble: 'pienso', mdart: 'dardos de monta', bullet: 'balas' };

/** Munición: `gear` = arma necesaria para usarla. */
export const AMMO = [
  { id: 'dart', label: 'Sueño', color: 0xd8c8ff, speed: 62, wait: 0.55 },
  { id: 'mdart', label: 'Monta', gear: 'crossbow', color: 0xffd257, speed: 80, wait: 0.6 },
  { id: 'bullet', label: 'Balas', gear: 'rifle', color: 0xfff0b0, speed: 190, wait: 0.3 },
];

/** Recetas del banco de trabajo. `gear` = mejora permanente con niveles. */
export const RECIPES = [
  { id: 'dart', name: 'Dardos somníferos ×4', info: 'Duermen a un animal para domesticarlo', cost: { wood: 4, fiber: 3, berry: 3 }, give: { dart: 4 } },
  { id: 'crossbow', name: 'Ballesta', info: 'Arma para disparar dardos de monta', gear: 1, cost: { wood: 14, fiber: 10 } },
  { id: 'mdart', name: 'Dardos de monta ×4', info: 'Calman a un animal salvaje para montarlo', need: 'crossbow', cost: { wood: 3, fiber: 4, berry: 4 }, give: { mdart: 4 } },
  { id: 'rifle', name: 'Rifle', info: 'Arma de balas para cazar y defenderte', gear: 1, cost: { wood: 18, stone: 25 } },
  { id: 'bullet', name: 'Balas ×10', info: 'Un animal muy herido se rinde y se deja montar', need: 'rifle', cost: { stone: 6, wood: 2 }, give: { bullet: 10 } },
  { id: 'kibble', name: 'Pienso', info: 'Domestica tres veces más rápido', cost: { egg: 1, meat: 2, berry: 4 }, give: { kibble: 1 } },
  { id: 'teeth', name: 'Fundas de piedra', info: '+25 % de daño y recolección', gear: 3, cost: { stone: 20, wood: 10 } },
  { id: 'saddle', name: 'Silla blindada', info: 'Recibes un 15 % menos de daño', gear: 3, cost: { fiber: 20, wood: 12, stone: 8 } },
];
export const costOf = (r, gear) => (r.gear ? Object.fromEntries(Object.entries(r.cost).map(([k, v]) => [k, v * ((gear[r.id] || 0) + 1)])) : r.cost);
export const canPay = (bag, cost) => Object.entries(cost).every(([k, v]) => bag[k] >= v);
export const pay = (bag, cost, sign = -1) => { for (const k in cost) bag[k] += sign * cost[k]; };
export const costText = (cost) => Object.entries(cost).map(([k, v]) => `${v} ${ITEMS[k]}`).join(' · ');

/** Primeros pasos: se muestran de uno en uno. */
export const GOALS = [
  { text: 'Muerde un árbol para sacar madera', done: (s) => s.bag.wood >= 4 },
  { text: 'Pasa por encima de los arbustos con bayas', done: (s) => s.bag.berry >= 3 && s.bag.fiber >= 3 },
  { text: 'Abre Fabricar y haz dardos somníferos', done: (s) => s.bag.dart > 0 || s.flags.slept },
  { text: 'Apunta a un animal y dispárale dardos hasta que caiga', done: (s) => s.flags.slept },
  { text: 'Acércate al animal dormido y dale de comer', done: (s) => s.flags.tamed },
  { text: 'Abre Construir y coloca un suelo', done: (s) => s.flags.floor },
  { text: 'Rodéalo de muros y pon un baúl: será tu casa', done: (s) => s.flags.chest },
  { text: 'Fabrica una ballesta y dardos de monta', done: (s) => s.bag.mdart > 0 || s.flags.rode },
  { text: 'Calma a un animal salvaje, bájate del rex y móntalo', done: (s) => s.flags.rode },
];
