export const ITEMS = { wood: 'madera', stone: 'piedra', fiber: 'fibra', berry: 'bayas', meat: 'carne', egg: 'huevos', dart: 'dardos', kibble: 'pienso' };

/** Recetas del banco de trabajo. `gear` = mejora permanente con niveles. */
export const RECIPES = [
  { id: 'dart', name: 'Dardos somníferos ×4', info: 'Duermen a un animal para domesticarlo', cost: { wood: 4, fiber: 3, berry: 3 }, give: { dart: 4 } },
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
];
