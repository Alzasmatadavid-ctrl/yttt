/**
 * Biblioteca de ejercicios, organizada por plano anatómico. Cada plantilla genera un modelo 2D
 * editable a partir de parámetros EXPLÍCITOS (longitudes, cargas, rango de movimiento) que el
 * usuario ve y puede cambiar. Los valores por defecto son ejemplos, no datos antropométricos de referencia.
 */
import type { ExerciseTemplate, TemplateParam, ViewSpec } from './helpers';
import { ScenarioBuilder, angDeg, atNode, bisect, circleIntersect, conv, DOWN, mass, onSeg, polar, UP, weight } from './helpers';
import type { V2 } from '../vector';
import type { AnatomicalPlane } from '../model';
import { MUSCLES } from '../muscles';

export type { ExerciseTemplate, TemplateParam } from './helpers';

const P = {
  upperArm: (d = 0.3): TemplateParam => ({ key: 'Lu', label: 'Longitud del brazo (hombro–codo)', kind: 'length', default: d, min: 0.1, max: 0.6 }),
  forearm: (d = 0.32): TemplateParam => ({ key: 'Lf', label: 'Longitud codo–centro de agarre', kind: 'length', default: d, min: 0.1, max: 0.6 }),
  load: (label: string, d: number): TemplateParam => ({ key: 'm', label, kind: 'mass', default: d, min: 0, max: 500 }),
  angle: (key: string, label: string, d: number, min = -180, max = 270): TemplateParam => ({ key, label, kind: 'angle', default: d, min, max }),
};

const SAG: ViewSpec = { plane: 'sagital', camera: 'lateral-derecha', text: 'Plano sagital, vista lateral derecha (anterior a la derecha)' };
const ELBOW = () => conv('Flexión', 'Extensión', 1, 0, 90, { positive: MUSCLES.elbowFlex, negative: MUSCLES.elbowExt });

const TIP_TRIPOD = 'Trípode y cámara fija: sin zoom ni movimiento durante la serie. Evita el gran angular muy cerca del cuerpo porque deforma las proporciones.';
const TIP_MIRROR = 'Si grabas el lado izquierdo, activa «Espejo» al cargar el vídeo para compararlo con el modelo.';
const sagTips = (height: string, extra: string[] = []) => [
  'Cámara de lado (perfil derecho), con el eje óptico perpendicular al plano sagital.',
  `Altura de la cámara: ${height}. Distancia: 2–3 m, encuadrando todo el recorrido.`,
  ...extra,
  TIP_TRIPOD,
  TIP_MIRROR,
];

/** Tronco + hombro para los ejercicios de brazo en bipedestación (vista lateral). */
function armBase(b: ScenarioBuilder, Lu: number, shoulderFlexDeg: number) {
  const hip: V2 = [-0.05, -0.52];
  const sh: V2 = [0, 0];
  const trunkDir = angDeg(hip, sh);
  b.point('cadera', 'Cadera', hip);
  b.joint('hombro', 'Hombro', sh, conv('Flexión', 'Extensión', 1, -90 - trunkDir, 90, { positive: MUSCLES.shoulderFlex, negative: MUSCLES.shoulderExt }));
  const armDir = -90 + shoulderFlexDeg;
  const elbow = polar(sh, armDir, Lu);
  b.joint('codo', 'Codo', elbow, ELBOW());
  b.seg('tronco', 'Tronco', 'cadera', 'hombro');
  b.seg('brazo', 'Brazo', 'hombro', 'codo');
  return { armDir, elbow };
}

const armSilhouette = (b: ScenarioBuilder) =>
  b.silhouette({ tronco: 0.24, brazo: 0.09, antebrazo: 0.075 }, { node: 'hombro', awayFrom: 'cadera', dist: 0.25, r: 0.1 });

// ───────────────────────────── PLANO SAGITAL ─────────────────────────────

const curlDumbbell: ExerciseTemplate = {
  id: 'curl-mancuerna',
  name: 'Curl de bíceps con mancuerna',
  group: 'Codo',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Flexión de codo',
  muscles: {
    primary: ['Bíceps braquial', 'Braquial', 'Braquiorradial'],
    synergists: ['Pronador redondo', 'Flexores del antebrazo'],
    stabilizers: ['Deltoides anterior y manguito rotador (fijan el hombro)', 'Core (evita el balanceo)'],
  },
  cameraTips: sagTips('la del codo'),
  summary: 'Peso libre: la fuerza siempre es vertical; el momento externo es máximo con el antebrazo horizontal.',
  params: [
    P.upperArm(),
    P.forearm(),
    P.load('Masa de la mancuerna', 10),
    P.angle('start', 'Flexión de codo inicial (°)', 0),
    P.angle('end', 'Flexión de codo final (°)', 140),
    { key: 'biceps', label: 'Incluir bíceps equivalente (modelo simplificado)', kind: 'bool', default: 1 },
    { key: 'ins', label: 'Inserción del bíceps: distancia al codo', kind: 'length', default: 0.045, min: 0.01, max: 0.15, help: 'Valor de ejemplo editable. Origen del músculo modelado en el hombro.' },
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Curl con mancuerna', SAG, 'curl-mancuerna', p);
    const { armDir, elbow } = armBase(b, p.Lu, 0);
    b.point('mano', 'Mano (agarre)', polar(elbow, armDir + p.start, p.Lf));
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.force('carga', 'Mancuerna', 'load', atNode('mano'), DOWN, mass(p.m));
    if (p.biceps)
      b.force('biceps', 'Bíceps (equivalente)', 'muscle', onSeg(b.segId('antebrazo'), Math.min(1, p.ins / p.Lf)), { kind: 'toward', nodeId: b.id('hombro') }, { kind: 'equilibrium', pivotNodeId: b.id('codo'), scope: 'subtree' });
    b.driver('antebrazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'three', a: b.id('hombro'), vertex: b.id('codo'), b: b.id('mano') });
    b.angle({ kind: 'segForce', segmentId: b.segId('antebrazo'), forceId: b.forceId('carga') });
    armSilhouette(b);
    return b.finish({
      root: 'cadera',
      analysisJoint: 'codo',
      analysisForce: 'carga',
      displayJoint: 'codo',
      startLabel: 'Codo extendido',
      endLabel: 'Flexión final',
      mainLoadN: weight(p.m),
      notes:
        'Modelo plano estático. La mancuerna se representa por su peso (m·g₀, vertical hacia abajo) aplicado en el centro del agarre. ' +
        'El momento externo sobre el codo es M = F·d⊥, con d⊥ = L·sen(flexión): nulo con el antebrazo vertical y máximo a 90°. ' +
        (p.biceps
          ? 'El bíceps se modela como un único músculo equivalente con origen en el hombro y su magnitud se calcula por equilibrio (ΣM codo = 0). No incluye el peso del antebrazo.'
          : 'No incluye el peso del antebrazo ni fuerzas musculares.'),
    });
  },
};

const curlCable: ExerciseTemplate = {
  id: 'curl-polea',
  name: 'Curl de bíceps en polea baja',
  group: 'Codo',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Flexión de codo',
  muscles: {
    primary: ['Bíceps braquial', 'Braquial', 'Braquiorradial'],
    synergists: ['Pronador redondo', 'Flexores del antebrazo'],
    stabilizers: ['Deltoides y manguito rotador (fijan el hombro)', 'Core'],
  },
  cameraTips: sagTips('la del codo', ['Encuadra también la polea: la dirección del cable define el brazo de momento.']),
  summary: 'El cable tira hacia la polea: la dirección de la fuerza cambia a lo largo del recorrido.',
  params: [
    P.upperArm(),
    P.forearm(),
    P.load('Masa seleccionada en la pila', 10),
    { key: 'factor', label: 'Factor de transmisión (1 = polea simple, 0,5 = 2:1)', kind: 'ratio', default: 1, min: 0.1, max: 4, step: 0.05 },
    { key: 'px', label: 'Polea: distancia horizontal al codo (+ delante)', kind: 'length', default: 0.2, min: -2, max: 2 },
    { key: 'py', label: 'Polea: altura respecto al codo (− debajo)', kind: 'length', default: -0.95, min: -2, max: 2 },
    P.angle('start', 'Flexión de codo inicial (°)', 0),
    P.angle('end', 'Flexión de codo final (°)', 140),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Curl en polea baja', SAG, 'curl-polea', p);
    const { armDir, elbow } = armBase(b, p.Lu, 0);
    b.point('mano', 'Mano (agarre)', polar(elbow, armDir + p.start, p.Lf));
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.point('polea', 'Polea', [elbow[0] + p.px, elbow[1] + p.py]);
    b.force('cable', 'Cable', 'cable', atNode('mano'), { kind: 'toward', nodeId: b.id('polea') }, mass(p.m, p.factor));
    b.driver('antebrazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'three', a: b.id('hombro'), vertex: b.id('codo'), b: b.id('mano') });
    b.angle({ kind: 'segForce', segmentId: b.segId('antebrazo'), forceId: b.forceId('cable') });
    armSilhouette(b);
    return b.finish({
      root: 'cadera',
      analysisJoint: 'codo',
      analysisForce: 'cable',
      displayJoint: 'codo',
      startLabel: 'Codo extendido',
      endLabel: 'Flexión final',
      mainLoadN: weight(p.m) * p.factor,
      notes:
        'Tensión del cable = m·g₀·factor (polea ideal, sin rozamiento ni inercia). La fuerza apunta siempre desde la mano hacia la polea, ' +
        'así que no es vertical como en la mancuerna: el pico de momento se desplaza y puede haber momento ya con el antebrazo vertical. ' +
        'El momento cambia de sentido cuando el antebrazo queda alineado con el cable.',
    });
  },
};

const tricepsPushdown: ExerciseTemplate = {
  id: 'triceps-polea',
  name: 'Extensión de tríceps en polea alta',
  group: 'Codo',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Extensión de codo',
  muscles: {
    primary: ['Tríceps braquial (cabezas lateral, medial y larga)', 'Ancóneo'],
    stabilizers: ['Dorsal ancho y redondo mayor (mantienen el brazo junto al tronco)', 'Core'],
  },
  cameraTips: sagTips('la del codo', ['Encuadra la polea alta para ver la dirección del cable.']),
  summary: 'Polea alta: el cable tira hacia arriba y la carga crea un momento flexor que el tríceps debe vencer.',
  params: [
    P.upperArm(),
    P.forearm(),
    P.load('Masa seleccionada en la pila', 15),
    { key: 'factor', label: 'Factor de transmisión', kind: 'ratio', default: 1, min: 0.1, max: 4, step: 0.05 },
    { key: 'px', label: 'Polea: distancia horizontal al codo (+ delante)', kind: 'length', default: 0.15, min: -2, max: 2 },
    { key: 'py', label: 'Polea: altura respecto al codo (+ encima)', kind: 'length', default: 1.0, min: -2, max: 2.5 },
    P.angle('start', 'Flexión de codo inicial (°)', 100),
    P.angle('end', 'Flexión de codo final (°)', 0),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Extensión de tríceps en polea', SAG, 'triceps-polea', p);
    const { armDir, elbow } = armBase(b, p.Lu, 0);
    b.point('mano', 'Mano (agarre)', polar(elbow, armDir + p.start, p.Lf));
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.point('polea', 'Polea alta', [elbow[0] + p.px, elbow[1] + p.py]);
    b.force('cable', 'Cable', 'cable', atNode('mano'), { kind: 'toward', nodeId: b.id('polea') }, mass(p.m, p.factor));
    b.driver('antebrazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'three', a: b.id('hombro'), vertex: b.id('codo'), b: b.id('mano') });
    b.angle({ kind: 'segForce', segmentId: b.segId('antebrazo'), forceId: b.forceId('cable') });
    armSilhouette(b);
    return b.finish({
      root: 'cadera',
      analysisJoint: 'codo',
      analysisForce: 'cable',
      displayJoint: 'codo',
      startLabel: 'Codo flexionado',
      endLabel: 'Extensión completa',
      mainLoadN: weight(p.m) * p.factor,
      notes:
        'Brazo fijo junto al tronco; el antebrazo gira alrededor del codo. Tensión = m·g₀·factor dirigida hacia la polea alta. ' +
        'El momento externo es flexor (tiende a doblar el codo); el momento interno necesario (tríceps) es extensor.',
    });
  },
};

const tricepsOverhead: ExerciseTemplate = {
  id: 'triceps-overhead',
  name: 'Extensión de tríceps por encima de la cabeza',
  group: 'Codo',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Extensión de codo con el hombro flexionado',
  muscles: {
    primary: ['Tríceps braquial (con énfasis en la cabeza larga, estirada por la flexión del hombro)', 'Ancóneo'],
    stabilizers: ['Deltoides y manguito rotador', 'Serrato anterior y trapecio (mantienen el brazo elevado)', 'Core'],
  },
  cameraTips: sagTips('la del codo (por encima de la cabeza)'),
  summary: 'Con el brazo elevado, la mancuerna tras la cabeza genera el mayor momento con el antebrazo horizontal.',
  params: [
    P.upperArm(),
    P.forearm(),
    P.load('Masa de la mancuerna', 12),
    P.angle('shoulder', 'Flexión de hombro (°): 180 = brazo vertical', 180, 90, 200),
    P.angle('start', 'Flexión de codo inicial (°)', 140),
    P.angle('end', 'Flexión de codo final (°)', 0),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Extensión de tríceps sobre la cabeza', SAG, 'triceps-overhead', p);
    const { armDir, elbow } = armBase(b, p.Lu, p.shoulder);
    b.point('mano', 'Mano (agarre)', polar(elbow, armDir + p.start, p.Lf));
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.force('carga', 'Mancuerna', 'load', atNode('mano'), DOWN, mass(p.m));
    b.driver('antebrazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'three', a: b.id('hombro'), vertex: b.id('codo'), b: b.id('mano') });
    b.angle({ kind: 'segForce', segmentId: b.segId('antebrazo'), forceId: b.forceId('carga') });
    armSilhouette(b);
    return b.finish({
      root: 'cadera',
      analysisJoint: 'codo',
      analysisForce: 'carga',
      displayJoint: 'codo',
      startLabel: 'Mancuerna tras la cabeza',
      endLabel: 'Extensión completa',
      mainLoadN: weight(p.m),
      notes:
        'Brazo elevado y fijo. El peso de la mancuerna es vertical; su brazo de momento respecto al codo es la distancia horizontal codo–agarre. ' +
        'El momento externo es flexor y es máximo cuando el antebrazo pasa por la horizontal (flexión de 90° con el brazo vertical).',
    });
  },
};

const benchPress: ExerciseTemplate = {
  id: 'press-banca',
  name: 'Press banca',
  group: 'Pecho y hombro',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: 'Plano sagital, vista lateral derecha (decúbito supino, cabeza a la izquierda; longitudes proyectadas)',
  action: 'Flexión y aducción horizontal de hombro, extensión de codo',
  muscles: {
    primary: ['Pectoral mayor', 'Deltoides anterior', 'Tríceps braquial'],
    synergists: ['Coracobraquial', 'Serrato anterior'],
    stabilizers: ['Manguito rotador', 'Romboides y trapecio medio (retracción escapular)', 'Core y glúteos (base y arco)'],
  },
  cameraTips: sagTips('la del banco, a nivel del hombro', ['En vista lateral se ve la trayectoria de la barra; la apertura de codos se valora mejor con otra cámara frontal o cenital.']),
  summary: 'Momento de la barra sobre hombro y codo: la distancia horizontal barra–articulación es el brazo de momento.',
  params: [
    { key: 'Lu', label: 'Brazo proyectado en el plano sagital', kind: 'length', default: 0.19, min: 0.08, max: 0.4, help: 'Con los codos abiertos el brazo se ve acortado en vista lateral.' },
    { key: 'Lf', label: 'Antebrazo (codo–barra)', kind: 'length', default: 0.3, min: 0.15, max: 0.45 },
    P.load('Carga por brazo (mitad del total)', 40),
    { key: 'bx', label: 'Toque en el pecho: distancia hacia los pies desde el hombro', kind: 'length', default: 0.05, min: -0.1, max: 0.2 },
    { key: 'by', label: 'Toque en el pecho: altura sobre el hombro', kind: 'length', default: 0.12, min: 0, max: 0.3 },
  ],
  build: (p) => {
    const view: ViewSpec = { plane: 'sagital', camera: 'lateral-derecha', text: benchPress.viewText };
    const b = new ScenarioBuilder('Press banca', view, 'press-banca', p);
    const hip: V2 = [0.55, 0];
    const sh: V2 = [0, 0];
    const trunkDir = angDeg(hip, sh); // 180°
    b.point('cadera', 'Cadera', hip);
    b.joint('hombro', 'Hombro', sh, conv('Flexión (proy.)', 'Extensión (proy.)', 1, 0 - trunkDir, 90, { positive: MUSCLES.shoulderFlexPress, negative: MUSCLES.shoulderExt }));
    const bottom: V2 = [p.bx, p.by];
    const e1 = circleIntersect(sh, p.Lu, bottom, p.Lf, 1);
    const e2 = circleIntersect(sh, p.Lu, bottom, p.Lf, -1);
    const cands = [e1, e2].filter(Boolean) as V2[];
    const elbow = cands.sort((a, c) => a[1] - c[1])[0] ?? [p.bx, p.by - p.Lf];
    b.joint('codo', 'Codo', elbow, conv('Flexión (proy.)', 'Extensión (proy.)', 1, 0, 90, { positive: MUSCLES.elbowFlex, negative: MUSCLES.elbowExt }));
    b.point('barra', 'Barra (mano)', bottom);
    b.seg('tronco', 'Tronco', 'cadera', 'hombro');
    b.seg('brazo', 'Brazo', 'hombro', 'codo');
    b.seg('antebrazo', 'Antebrazo', 'codo', 'barra');
    const top: V2 = [0, p.Lu + p.Lf];
    b.force('carga', 'Barra (carga por brazo)', 'load', atNode('barra'), DOWN, mass(p.m));
    const shStart = angDeg(sh, elbow); // flexión proyectada = ángulo absoluto del brazo
    b.driver('brazo', 'joint', [
      [0, shStart],
      [1, 90],
    ]);
    b.constraint('Trayectoria recta de la barra (pecho → bloqueo)', 'barra', { kind: 'line', x1: bottom[0], y1: bottom[1], x2: top[0], y2: top[1] }, ['antebrazo']);
    b.ref('Banco', [-0.3, -0.1], [0.8, -0.1]);
    b.angle({ kind: 'segRef', segmentId: b.segId('antebrazo'), ref: 'vertical' });
    b.silhouette({ tronco: 0.22, brazo: 0.09, antebrazo: 0.075 }, { node: 'hombro', awayFrom: 'cadera', dist: 0.24, r: 0.1 });
    return b.finish({
      root: 'cadera',
      analysisJoint: 'hombro',
      analysisForce: 'carga',
      displayJoint: null,
      startLabel: 'Barra en el pecho',
      endLabel: 'Bloqueo',
      mainLoadN: weight(p.m),
      guideAngle: 180,
      notes:
        'Modelo 2D simplificado en proyección sagital: los ángulos articulares son proyecciones (el press real es tridimensional). ' +
        'La barra recorre una línea recta desde el pecho hasta la vertical del hombro. Su peso es vertical, así que el brazo de momento respecto a ' +
        'cada articulación es la distancia horizontal entre la barra y esa articulación: con el antebrazo vertical el momento en el codo es casi nulo.',
    });
  },
};

const militaryPress: ExerciseTemplate = {
  id: 'press-militar',
  name: 'Press militar',
  group: 'Hombro',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Flexión de hombro y extensión de codo',
  muscles: {
    primary: ['Deltoides anterior y medio', 'Tríceps braquial'],
    synergists: ['Pectoral mayor (porción clavicular)', 'Trapecio superior y serrato anterior (rotación superior de la escápula)'],
    stabilizers: ['Core', 'Glúteos', 'Erectores espinales'],
  },
  cameraTips: sagTips('la de los hombros', ['Encuadra desde los pies hasta la barra en el bloqueo.']),
  summary: 'El momento flexor de hombro disminuye a medida que la barra se alinea sobre la articulación.',
  params: [
    P.upperArm(0.3),
    { key: 'Lf', label: 'Antebrazo (codo–barra)', kind: 'length', default: 0.3, min: 0.15, max: 0.45 },
    P.load('Carga por brazo (mitad del total)', 20),
    { key: 'bx', label: 'Posición inicial de la barra: delante del hombro', kind: 'length', default: 0.1, min: 0, max: 0.25 },
    { key: 'by', label: 'Posición inicial de la barra: altura sobre el hombro', kind: 'length', default: 0.05, min: -0.1, max: 0.2 },
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Press militar', SAG, 'press-militar', p);
    const hip: V2 = [0, -0.5];
    const sh: V2 = [0, 0];
    const trunkDir = angDeg(hip, sh); // 90°
    b.point('cadera', 'Cadera', hip);
    b.joint('hombro', 'Hombro', sh, conv('Flexión', 'Extensión', 1, -90 - trunkDir, 90, { positive: MUSCLES.shoulderFlex, negative: MUSCLES.shoulderExt }));
    const bottom: V2 = [p.bx, p.by];
    const e1 = circleIntersect(sh, p.Lu, bottom, p.Lf, 1);
    const e2 = circleIntersect(sh, p.Lu, bottom, p.Lf, -1);
    const cands = [e1, e2].filter(Boolean) as V2[];
    const elbow = cands.sort((a, c) => c[0] - a[0])[0] ?? [p.bx + 0.05, p.by - p.Lf];
    b.joint('codo', 'Codo', elbow, ELBOW());
    b.point('barra', 'Barra (mano)', bottom);
    b.seg('tronco', 'Tronco', 'cadera', 'hombro');
    b.seg('brazo', 'Brazo', 'hombro', 'codo');
    b.seg('antebrazo', 'Antebrazo', 'codo', 'barra');
    const top: V2 = [0, p.Lu + p.Lf];
    b.force('carga', 'Barra (carga por brazo)', 'load', atNode('barra'), DOWN, mass(p.m));
    const shStart = angDeg(sh, elbow) + 90; // flexión de hombro con el brazo colgando = 0
    b.driver('brazo', 'joint', [
      [0, shStart],
      [1, 180],
    ]);
    b.constraint('Trayectoria recta de la barra', 'barra', { kind: 'line', x1: bottom[0], y1: bottom[1], x2: top[0], y2: top[1] }, ['antebrazo']);
    b.ref('Vertical del hombro', [0, -0.55], [0, 0.75]);
    b.angle({ kind: 'three', a: b.id('cadera'), vertex: b.id('hombro'), b: b.id('codo') });
    b.silhouette({ tronco: 0.24, brazo: 0.09, antebrazo: 0.075 }, { node: 'hombro', awayFrom: 'cadera', dist: 0.25, r: 0.1 });
    return b.finish({
      root: 'cadera',
      analysisJoint: 'hombro',
      analysisForce: 'carga',
      displayJoint: 'hombro',
      startLabel: 'Barra en clavículas',
      endLabel: 'Bloqueo',
      mainLoadN: weight(p.m),
      notes:
        'Tronco vertical y fijo. La barra sube en línea recta desde delante del hombro hasta su vertical. ' +
        'Su peso es vertical: el brazo de momento en el hombro es la distancia horizontal barra–hombro y tiende a cero en el bloqueo.',
    });
  },
};

const lowerBodyConvs = () => ({
  ankle: conv('Dorsiflexión', 'Flexión plantar', -1, 90, 0, { positive: MUSCLES.ankleDF, negative: MUSCLES.anklePF }),
  knee: conv('Flexión', 'Extensión', 1, 0, 90, { positive: MUSCLES.kneeFlex, negative: MUSCLES.kneeExt }),
  hip: conv('Flexión', 'Extensión', -1, 0, 90, { positive: MUSCLES.hipFlex, negative: MUSCLES.hipExt }),
});

const squat: ExerciseTemplate = {
  id: 'sentadilla',
  name: 'Sentadilla con barra',
  group: 'Rodilla y cadera',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Extensión de rodilla y de cadera',
  muscles: {
    primary: ['Cuádriceps', 'Glúteo mayor', 'Aductor mayor'],
    synergists: ['Sóleo', 'Isquiosurales'],
    stabilizers: ['Erectores espinales', 'Core'],
  },
  cameraTips: sagTips('la de la cadera en el fondo (aprox. a la altura de la rodilla)', ['Encuadra desde los pies hasta la barra; el mediopié debe verse para comprobar el equilibrio.']),
  summary: 'Barra equilibrada sobre el mediopié: compara los momentos externos de rodilla y cadera durante el descenso.',
  params: [
    { key: 'Ls', label: 'Pierna (tobillo–rodilla)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Lt', label: 'Muslo (rodilla–cadera)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Ltr', label: 'Tronco (cadera–barra)', kind: 'length', default: 0.5, min: 0.25, max: 0.8 },
    P.load('Masa de la barra', 80),
    P.angle('knee', 'Flexión de rodilla final (°)', 130, 10, 160),
    P.angle('ankle', 'Dorsiflexión final (inclinación de la tibia, °)', 35, 0, 50),
    { key: 'mx', label: 'Mediopié: distancia por delante del tobillo', kind: 'length', default: 0.05, min: -0.05, max: 0.15 },
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Sentadilla con barra', SAG, 'sentadilla', p);
    const c = lowerBodyConvs();
    const ankle: V2 = [0, 0.08];
    b.joint('tobillo', 'Tobillo', ankle, c.ankle);
    b.point('punta', 'Punta del pie', [0.2, 0]);
    const knee = polar(ankle, 85, p.Ls);
    b.joint('rodilla', 'Rodilla', knee, c.knee);
    const hip = polar(knee, 90, p.Lt);
    b.joint('cadera', 'Cadera', hip, c.hip);
    const cc = (p.mx - hip[0]) / p.Ltr;
    const trunk = Math.abs(cc) <= 1 ? (Math.acos(cc) * 180) / Math.PI : 90;
    b.point('barra', 'Barra', polar(hip, trunk, p.Ltr));
    b.seg('pie', 'Pie', 'tobillo', 'punta');
    b.seg('pierna', 'Pierna', 'tobillo', 'rodilla');
    b.seg('muslo', 'Muslo', 'rodilla', 'cadera');
    b.seg('tronco', 'Tronco', 'cadera', 'barra');
    b.force('carga', 'Barra', 'load', atNode('barra'), DOWN, mass(p.m));
    b.driver('pierna', 'joint', [
      [0, 5],
      [1, p.ankle],
    ]);
    b.driver('muslo', 'joint', [
      [0, 5],
      [1, p.knee],
    ]);
    b.constraint('Barra sobre el mediopié', 'barra', { kind: 'x', x: p.mx }, ['tronco']);
    b.ref('Suelo', [-0.55, 0], [0.75, 0]);
    b.ref('Vertical del mediopié', [p.mx, 0], [p.mx, 1.65]);
    b.angle({ kind: 'three', a: b.id('tobillo'), vertex: b.id('rodilla'), b: b.id('cadera') });
    b.angle({ kind: 'three', a: b.id('rodilla'), vertex: b.id('cadera'), b: b.id('barra') });
    b.silhouette({ pie: 0.07, pierna: 0.1, muslo: 0.15, tronco: 0.26 }, { node: 'barra', awayFrom: 'cadera', dist: 0.17, r: 0.1 });
    return b.finish({
      root: 'tobillo',
      analysisJoint: 'rodilla',
      analysisForce: 'carga',
      displayJoint: 'rodilla',
      startLabel: 'De pie',
      endLabel: 'Fondo',
      mainLoadN: weight(p.m),
      notes:
        'Pie apoyado y fijo. Se imponen la dorsiflexión y la flexión de rodilla; la inclinación del tronco la calcula el programa para que la barra ' +
        'permanezca sobre el mediopié (equilibrio). Sólo se incluye el peso de la barra: el peso corporal por encima de cada articulación no está ' +
        'modelado (añádelo como peso segmentario si lo necesitas). El brazo de momento de la barra en rodilla y cadera es su distancia horizontal a cada articulación.',
    });
  },
};

const rdl: ExerciseTemplate = {
  id: 'peso-muerto-rumano',
  name: 'Peso muerto rumano',
  group: 'Rodilla y cadera',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Extensión de cadera',
  muscles: {
    primary: ['Glúteo mayor', 'Isquiosurales', 'Aductor mayor'],
    stabilizers: ['Erectores espinales (isométrico)', 'Dorsal ancho (mantiene la barra pegada)', 'Trapecio y musculatura del agarre', 'Core'],
  },
  cameraTips: sagTips('la de la cadera', ['Encuadra el cuerpo entero: hay que ver la inclinación del tronco y la barra sobre el mediopié.']),
  summary: 'Bisagra de cadera con la barra sobre el mediopié: el momento extensor de cadera crece con la inclinación del tronco.',
  params: [
    { key: 'Ls', label: 'Pierna (tobillo–rodilla)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Lt', label: 'Muslo (rodilla–cadera)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Ltr', label: 'Tronco (cadera–hombro)', kind: 'length', default: 0.5, min: 0.25, max: 0.8 },
    { key: 'La', label: 'Brazos (hombro–barra)', kind: 'length', default: 0.6, min: 0.3, max: 0.9 },
    P.load('Masa de la barra', 60),
    P.angle('hip', 'Flexión de cadera final (°)', 80, 10, 130),
    P.angle('k0', 'Flexión de rodilla inicial (°)', 5, 0, 60),
    P.angle('k1', 'Flexión de rodilla final (°)', 20, 0, 60),
    { key: 'mx', label: 'Mediopié: distancia por delante del tobillo', kind: 'length', default: 0.05, min: -0.05, max: 0.15 },
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Peso muerto rumano', SAG, 'peso-muerto-rumano', p);
    const c = lowerBodyConvs();
    const ankle: V2 = [0, 0.08];
    const place = (shank: number) => {
      const knee = polar(ankle, shank, p.Ls);
      const thigh = shank + p.k0;
      const hip = polar(knee, thigh, p.Lt);
      const sh = polar(hip, thigh, p.Ltr);
      const bar = polar(sh, -90, p.La);
      return { knee, hip, sh, bar };
    };
    const shank = bisect((s) => place(s).bar[0] - p.mx, 60, 120);
    const g = place(shank);
    b.joint('tobillo', 'Tobillo', ankle, c.ankle);
    b.point('punta', 'Punta del pie', [0.2, 0]);
    b.joint('rodilla', 'Rodilla', g.knee, c.knee);
    b.joint('cadera', 'Cadera', g.hip, c.hip);
    b.joint('hombro', 'Hombro', g.sh, conv('Flexión', 'Extensión', 1, -180, 90, { positive: MUSCLES.shoulderFlex, negative: MUSCLES.shoulderExt }));
    b.point('barra', 'Barra (manos)', g.bar);
    b.seg('pie', 'Pie', 'tobillo', 'punta');
    b.seg('pierna', 'Pierna', 'tobillo', 'rodilla');
    b.seg('muslo', 'Muslo', 'rodilla', 'cadera');
    b.seg('tronco', 'Tronco', 'cadera', 'hombro');
    b.seg('brazos', 'Brazos', 'hombro', 'barra');
    b.force('carga', 'Barra', 'load', atNode('barra'), DOWN, mass(p.m));
    b.driver('muslo', 'joint', [
      [0, p.k0],
      [1, p.k1],
    ]);
    b.driver('tronco', 'joint', [
      [0, 0],
      [1, p.hip],
    ]);
    b.driver('brazos', 'absolute', [
      [0, -90],
      [1, -90],
    ]);
    b.constraint('Barra sobre el mediopié', 'barra', { kind: 'x', x: p.mx }, ['pierna']);
    b.ref('Suelo', [-0.55, 0], [0.75, 0]);
    b.ref('Vertical del mediopié', [p.mx, 0], [p.mx, 1.6]);
    b.angle({ kind: 'three', a: b.id('rodilla'), vertex: b.id('cadera'), b: b.id('hombro') });
    b.silhouette({ pie: 0.07, pierna: 0.1, muslo: 0.15, tronco: 0.26, brazos: 0.085 }, { node: 'hombro', awayFrom: 'cadera', dist: 0.25, r: 0.1 });
    return b.finish({
      root: 'tobillo',
      analysisJoint: 'cadera',
      analysisForce: 'carga',
      displayJoint: 'cadera',
      startLabel: 'De pie',
      endLabel: 'Fondo de la bisagra',
      mainLoadN: weight(p.m),
      notes:
        'Se imponen la flexión de cadera y la de rodilla; los brazos cuelgan verticales y la inclinación de la tibia se ajusta para mantener la barra ' +
        'sobre el mediopié. Sólo se incluye el peso de la barra (no el del tronco): el brazo de momento en la cadera es la distancia horizontal cadera–barra.',
    });
  },
};

const legExtension: ExerciseTemplate = {
  id: 'extension-rodilla',
  name: 'Extensión de rodilla en máquina',
  group: 'Rodilla',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: 'Plano sagital, vista lateral derecha (sentado, anterior a la derecha)',
  action: 'Extensión de rodilla',
  muscles: {
    primary: ['Cuádriceps (recto femoral, vasto lateral, vasto medial y vasto intermedio)'],
    stabilizers: ['Flexores de cadera y agarre de la máquina (fijan la pelvis)'],
  },
  cameraTips: sagTips('la de la rodilla', ['Haz coincidir el eje de la máquina con la rodilla antes de grabar: así el brazo de momento de la almohadilla es real.']),
  summary: 'Almohadilla perpendicular a la pierna frente a lastre en el tobillo: misma articulación, perfiles de momento distintos.',
  params: [
    { key: 'Lt', label: 'Muslo (cadera–rodilla)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Ls', label: 'Rodilla–almohadilla', kind: 'length', default: 0.4, min: 0.15, max: 0.6 },
    {
      key: 'mode',
      label: 'Resistencia',
      kind: 'select',
      default: 0,
      options: [
        { value: 0, label: 'Máquina: almohadilla perpendicular a la pierna' },
        { value: 1, label: 'Lastre en el tobillo (peso vertical)' },
      ],
    },
    { key: 'F', label: 'Fuerza de la almohadilla', kind: 'force', default: 300, min: 0, max: 3000, help: 'En una máquina real depende de la leva y de la carga elegida.' },
    P.load('Masa del lastre (si se usa)', 10),
    P.angle('start', 'Flexión de rodilla inicial (°)', 90, 0, 150),
    P.angle('end', 'Flexión de rodilla final (°)', 0, 0, 150),
  ],
  build: (p) => {
    const view: ViewSpec = { plane: 'sagital', camera: 'lateral-derecha', text: legExtension.viewText };
    const b = new ScenarioBuilder('Extensión de rodilla', view, 'extension-rodilla', p);
    const hip: V2 = [-p.Lt, 0];
    b.point('hombro', 'Hombro', [-p.Lt - 0.08, 0.5]);
    // Ángulo de cadera entre tronco (hombro→cadera) y muslo: 0° con el muslo prolongando el tronco.
    b.joint('cadera', 'Cadera', hip, conv('Flexión', 'Extensión', -1, 180, 90, { positive: MUSCLES.hipFlex, negative: MUSCLES.hipExt }));
    b.joint('rodilla', 'Rodilla', [0, 0], conv('Flexión', 'Extensión', -1, 0, 90, { positive: MUSCLES.kneeFlex, negative: MUSCLES.kneeExt }));
    b.point('tobillo', 'Almohadilla / tobillo', polar([0, 0], -p.start, p.Ls));
    b.seg('tronco', 'Tronco', 'hombro', 'cadera');
    b.seg('muslo', 'Muslo', 'cadera', 'rodilla');
    b.seg('pierna', 'Pierna', 'rodilla', 'tobillo');
    if (p.mode === 1) b.force('carga', 'Lastre en el tobillo', 'load', atNode('tobillo'), DOWN, mass(p.m));
    else b.force('carga', 'Almohadilla de la máquina', 'machine', onSeg(b.segId('pierna'), 1), { kind: 'relative', angle: -Math.PI / 2 }, { kind: 'force', value: p.F });
    b.driver('pierna', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.ref('Asiento', [-p.Lt - 0.15, -0.09], [0.05, -0.09]);
    b.angle({ kind: 'three', a: b.id('cadera'), vertex: b.id('rodilla'), b: b.id('tobillo') });
    b.angle({ kind: 'segForce', segmentId: b.segId('pierna'), forceId: b.forceId('carga') });
    b.silhouette({ tronco: 0.24, muslo: 0.15, pierna: 0.1 }, { node: 'hombro', awayFrom: 'cadera', dist: 0.25, r: 0.1 });
    return b.finish({
      root: 'hombro',
      analysisJoint: 'rodilla',
      analysisForce: 'carga',
      displayJoint: 'rodilla',
      startLabel: 'Rodilla flexionada',
      endLabel: 'Extensión completa',
      mainLoadN: p.mode === 1 ? weight(p.m) : p.F,
      notes:
        p.mode === 1
          ? 'Lastre en el tobillo: el peso es vertical, así que su brazo de momento (distancia horizontal rodilla–tobillo) crece al extender y es máximo con la pierna horizontal.'
          : 'Máquina idealizada: la almohadilla empuja siempre perpendicular a la pierna (la fuerza gira con el segmento), por lo que el brazo de momento es constante ' +
            'e igual a la distancia rodilla–almohadilla. Compárala con la variante de lastre: la gravedad y la máquina no tienen la misma dirección.',
    });
  },
};

const legCurl: ExerciseTemplate = {
  id: 'curl-femoral',
  name: 'Curl femoral tumbado',
  group: 'Rodilla',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: 'Plano sagital, vista lateral derecha (decúbito prono, cabeza a la derecha)',
  action: 'Flexión de rodilla',
  muscles: {
    primary: ['Isquiosurales (bíceps femoral, semitendinoso y semimembranoso)'],
    synergists: ['Gastrocnemio', 'Sartorio', 'Grácil', 'Poplíteo'],
    stabilizers: ['Core (evita la hiperextensión lumbar)'],
  },
  cameraTips: sagTips('la de la rodilla, al nivel del banco', ['Alinea el eje de la máquina con la rodilla.']),
  summary: 'Flexión de rodilla en prono: con almohadilla perpendicular el momento es constante; con lastre cae al acercarse a 90°.',
  params: [
    { key: 'Lt', label: 'Muslo (cadera–rodilla)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Ls', label: 'Rodilla–almohadilla', kind: 'length', default: 0.4, min: 0.15, max: 0.6 },
    {
      key: 'mode',
      label: 'Resistencia',
      kind: 'select',
      default: 0,
      options: [
        { value: 0, label: 'Máquina: almohadilla perpendicular a la pierna' },
        { value: 1, label: 'Lastre en el tobillo (peso vertical)' },
      ],
    },
    { key: 'F', label: 'Fuerza de la almohadilla', kind: 'force', default: 250, min: 0, max: 3000 },
    P.load('Masa del lastre (si se usa)', 8),
    P.angle('start', 'Flexión de rodilla inicial (°)', 0, 0, 150),
    P.angle('end', 'Flexión de rodilla final (°)', 120, 0, 150),
  ],
  build: (p) => {
    const view: ViewSpec = { plane: 'sagital', camera: 'lateral-derecha', text: legCurl.viewText };
    const b = new ScenarioBuilder('Curl femoral tumbado', view, 'curl-femoral', p);
    // Prono con la cabeza a la derecha: el lado derecho mira a la cámara.
    const hip: V2 = [p.Lt, 0];
    b.point('hombro', 'Hombro', [p.Lt + 0.5, 0.04]);
    b.joint('cadera', 'Cadera', hip, conv('Flexión', 'Extensión', 1, 0, 90, { positive: MUSCLES.hipFlex, negative: MUSCLES.hipExt }));
    b.joint('rodilla', 'Rodilla', [0, 0], conv('Flexión', 'Extensión', -1, 0, 90, { positive: MUSCLES.kneeFlex, negative: MUSCLES.kneeExt }));
    b.point('tobillo', 'Almohadilla / tobillo', polar([0, 0], 180 - p.start, p.Ls));
    b.seg('tronco', 'Tronco', 'hombro', 'cadera');
    b.seg('muslo', 'Muslo', 'cadera', 'rodilla');
    b.seg('pierna', 'Pierna', 'rodilla', 'tobillo');
    if (p.mode === 1) b.force('carga', 'Lastre en el tobillo', 'load', atNode('tobillo'), DOWN, mass(p.m));
    else b.force('carga', 'Almohadilla de la máquina', 'machine', onSeg(b.segId('pierna'), 1), { kind: 'relative', angle: Math.PI / 2 }, { kind: 'force', value: p.F });
    b.driver('pierna', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.ref('Banco', [-0.1, -0.08], [p.Lt + 0.6, -0.08]);
    b.angle({ kind: 'three', a: b.id('cadera'), vertex: b.id('rodilla'), b: b.id('tobillo') });
    b.angle({ kind: 'segForce', segmentId: b.segId('pierna'), forceId: b.forceId('carga') });
    b.silhouette({ tronco: 0.22, muslo: 0.15, pierna: 0.1 }, { node: 'hombro', awayFrom: 'cadera', dist: 0.24, r: 0.1 });
    return b.finish({
      root: 'hombro',
      analysisJoint: 'rodilla',
      analysisForce: 'carga',
      displayJoint: 'rodilla',
      startLabel: 'Rodilla extendida',
      endLabel: 'Flexión final',
      mainLoadN: p.mode === 1 ? weight(p.m) : p.F,
      guideAngle: 0,
      notes:
        p.mode === 1
          ? 'Lastre en el tobillo: el peso es vertical; el brazo de momento es la distancia horizontal rodilla–tobillo, máxima con la rodilla extendida y nula a 90°.'
          : 'Máquina idealizada: la almohadilla empuja perpendicular a la pierna y el brazo de momento se mantiene constante a lo largo del recorrido.',
    });
  },
};

const hipThrust: ExerciseTemplate = {
  id: 'hip-thrust',
  name: 'Hip thrust',
  group: 'Cadera',
  plane: 'sagital',
  camera: 'lateral-derecha',
  viewText: SAG.text,
  action: 'Extensión de cadera',
  muscles: {
    primary: ['Glúteo mayor'],
    synergists: ['Isquiosurales', 'Aductor mayor'],
    stabilizers: ['Cuádriceps (mantiene la rodilla)', 'Core'],
  },
  cameraTips: sagTips('la de la cadera', ['Encuadra el banco y los pies: el apoyo de los pies determina la reacción del suelo.']),
  summary: 'Cadena cerrada entre banco y suelo: la reacción del suelo, calculada por equilibrio, genera el momento sobre la cadera.',
  params: [
    { key: 'Ltr', label: 'Tronco (apoyo escapular–cadera)', kind: 'length', default: 0.5, min: 0.3, max: 0.8 },
    { key: 'Lt', label: 'Muslo (cadera–rodilla)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    { key: 'Ls', label: 'Pierna (rodilla–tobillo)', kind: 'length', default: 0.43, min: 0.2, max: 0.7 },
    P.load('Masa de la barra', 100),
    { key: 'fx', label: 'Distancia horizontal apoyo escapular–tobillo', kind: 'length', default: 0.93, min: 0.5, max: 1.4 },
    { key: 'sy', label: 'Altura del apoyo escapular sobre el suelo', kind: 'length', default: 0.5, min: 0.3, max: 0.7 },
    P.angle('t0', 'Inclinación inicial del tronco (°, − hacia abajo)', -40, -70, 10),
    P.angle('t1', 'Inclinación final del tronco (°)', 0, -70, 20),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Hip thrust', SAG, 'hip-thrust', p);
    const sh: V2 = [0, p.sy];
    const ankle: V2 = [p.fx, 0.08];
    const toe: V2 = [p.fx + 0.2, 0];
    const hip = polar(sh, p.t0, p.Ltr);
    const knee = circleIntersect(hip, p.Lt, ankle, p.Ls, 1) ?? [(hip[0] + ankle[0]) / 2, Math.max(hip[1], ankle[1]) + 0.2];
    b.point('apoyo', 'Apoyo escapular (banco)', sh);
    b.joint('cadera', 'Cadera', hip, conv('Flexión', 'Extensión', 1, 0, 90, { positive: MUSCLES.hipFlex, negative: MUSCLES.hipExt }));
    b.joint('rodilla', 'Rodilla', knee, conv('Flexión', 'Extensión', -1, 0, 90, { positive: MUSCLES.kneeFlex, negative: MUSCLES.kneeExt }));
    // Ángulo relativo pierna (rodilla→tobillo) / pie (tobillo→punta): 0° con la tibia perpendicular al suelo y el pie apoyado.
    b.joint('tobillo', 'Tobillo', ankle, conv('Dorsiflexión', 'Flexión plantar', 1, 90 + angDeg(ankle, toe), 0, { positive: MUSCLES.ankleDF, negative: MUSCLES.anklePF }));
    b.point('punta', 'Punta del pie', toe);
    b.seg('tronco', 'Tronco', 'apoyo', 'cadera');
    b.seg('muslo', 'Muslo', 'cadera', 'rodilla');
    b.seg('pierna', 'Pierna', 'rodilla', 'tobillo');
    b.seg('pie', 'Pie', 'tobillo', 'punta');
    b.force('carga', 'Barra', 'load', atNode('cadera'), DOWN, mass(p.m));
    b.force('suelo', 'Reacción del suelo', 'reaction', onSeg(b.segId('pie'), 0.4), UP, { kind: 'equilibrium', pivotNodeId: b.id('apoyo'), scope: 'all' });
    b.driver('tronco', 'absolute', [
      [0, p.t0],
      [1, p.t1],
    ]);
    b.driver('pie', 'absolute', [
      [0, angDeg(ankle, toe)],
      [1, angDeg(ankle, toe)],
    ]);
    b.constraint('Pie fijo en el suelo', 'tobillo', { kind: 'point', x: ankle[0], y: ankle[1] }, ['muslo', 'pierna']);
    b.ref('Suelo', [-0.4, 0], [p.fx + 0.45, 0]);
    b.ref('Banco', [-0.45, p.sy - 0.08], [0.06, p.sy - 0.08]);
    b.angle({ kind: 'three', a: b.id('apoyo'), vertex: b.id('cadera'), b: b.id('rodilla') });
    b.silhouette({ tronco: 0.24, muslo: 0.15, pierna: 0.1, pie: 0.07 }, { node: 'apoyo', awayFrom: 'cadera', dist: 0.22, r: 0.1 });
    return b.finish({
      root: 'apoyo',
      analysisJoint: 'cadera',
      analysisForce: 'suelo',
      displayJoint: 'cadera',
      startLabel: 'Cadera abajo',
      endLabel: 'Extensión de cadera',
      mainLoadN: weight(p.m),
      guideAngle: 180,
      notes:
        'Cuerpo apoyado en dos puntos (escápulas en el banco y pies en el suelo) con reacciones verticales y sin rozamiento. ' +
        'La reacción del suelo se calcula por equilibrio de momentos de todo el sistema respecto al apoyo escapular: R = W·x_barra / x_pie. ' +
        'Sobre la cadera, la barra apoyada en la pelvis apenas tiene brazo de momento: el momento externo llega a través de la reacción del suelo ' +
        'que actúa sobre las piernas (sólido libre distal). No se incluye el peso corporal.',
    });
  },
};

// ───────────────────────────── PLANO FRONTAL ─────────────────────────────

const FRONT: ViewSpec = { plane: 'frontal', camera: 'posterior', text: 'Plano frontal, vista posterior (brazo derecho a la derecha)' };
const frontTips = (height: string, extra: string[] = []) => [
  'Cámara detrás del deportista, centrada en la columna, con el eje óptico perpendicular al plano frontal.',
  `Altura de la cámara: ${height}. Distancia: 2–3 m, que entren los brazos en la posición más abierta.`,
  ...extra,
  TIP_TRIPOD,
];

/** Pelvis, C7 y cintura escapular derecha en vista posterior. */
function frontalBase(b: ScenarioBuilder) {
  const pelvis: V2 = [0, -0.55];
  const c7: V2 = [0, 0.05];
  const sh: V2 = [0.18, 0];
  b.point('pelvis', 'Pelvis', pelvis);
  b.point('c7', 'Base del cuello (C7)', c7);
  const girdleDir = angDeg(c7, sh);
  b.joint('hombro', 'Hombro', sh, conv('Abducción', 'Aducción', 1, -90 - girdleDir, 90, { positive: MUSCLES.shoulderAbd, negative: MUSCLES.shoulderAdd }));
  b.seg('tronco', 'Tronco', 'pelvis', 'c7');
  b.seg('cintura', 'Cintura escapular', 'c7', 'hombro');
  return { sh };
}

const lateralRaise: ExerciseTemplate = {
  id: 'elevaciones-laterales',
  name: 'Elevaciones laterales',
  group: 'Hombro',
  plane: 'frontal',
  camera: 'posterior',
  viewText: FRONT.text,
  action: 'Abducción de hombro',
  muscles: {
    primary: ['Deltoides (porción media)', 'Supraespinoso'],
    synergists: ['Deltoides anterior y posterior', 'Trapecio superior y serrato anterior (rotación superior de la escápula)'],
    stabilizers: ['Core'],
  },
  cameraTips: frontTips('la de los hombros', ['También sirve de frente; elige «Frontal» al cargar el vídeo.']),
  summary: 'Abducción de hombro con mancuerna: el momento aductor externo crece hasta los 90° de abducción.',
  params: [
    P.upperArm(),
    P.forearm(),
    P.load('Masa de la mancuerna', 8),
    P.angle('start', 'Abducción inicial (°)', 0),
    P.angle('end', 'Abducción final (°)', 90),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Elevaciones laterales', FRONT, 'elevaciones-laterales', p);
    const { sh } = frontalBase(b);
    const armDir = -90 + p.start;
    const elbow = polar(sh, armDir, p.Lu);
    b.joint('codo', 'Codo', elbow, conv('Antihorario', 'Horario', 1, 0, 0));
    b.point('mano', 'Mano (agarre)', polar(elbow, armDir, p.Lf));
    b.seg('brazo', 'Brazo', 'hombro', 'codo');
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.force('carga', 'Mancuerna', 'load', atNode('mano'), DOWN, mass(p.m));
    b.driver('brazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'segRef', segmentId: b.segId('brazo'), ref: 'vertical' });
    b.angle({ kind: 'segForce', segmentId: b.segId('brazo'), forceId: b.forceId('carga') });
    b.silhouette({ tronco: 0.3, cintura: 0.1, brazo: 0.09, antebrazo: 0.075 }, { node: 'c7', awayFrom: 'pelvis', dist: 0.2, r: 0.1 });
    return b.finish({
      root: 'pelvis',
      analysisJoint: 'hombro',
      analysisForce: 'carga',
      displayJoint: 'hombro',
      startLabel: 'Brazo junto al cuerpo',
      endLabel: 'Abducción final',
      mainLoadN: weight(p.m),
      notes:
        'Brazo extendido como palanca rígida. El peso de la mancuerna es vertical: su brazo de momento respecto al hombro es la distancia horizontal ' +
        'hombro–mano, que crece con la abducción hasta ser máxima a 90°. No incluye el peso del propio brazo: puedes añadirlo con «Peso segmentario» ' +
        '(modelo de Dempster) introduciendo la masa corporal.',
    });
  },
};

const latPulldown: ExerciseTemplate = {
  id: 'jalon-pecho',
  name: 'Jalón al pecho en polea alta',
  group: 'Espalda',
  plane: 'frontal',
  camera: 'posterior',
  viewText: FRONT.text,
  action: 'Aducción de hombro con flexión de codo',
  muscles: {
    primary: ['Dorsal ancho', 'Redondo mayor'],
    synergists: ['Pectoral mayor (porción esternocostal)', 'Romboides y trapecio inferior (depresión y retracción escapular)', 'Bíceps braquial y braquial (flexión de codo)'],
    stabilizers: ['Core'],
  },
  cameraTips: frontTips('la de los hombros', ['Encuadra la barra en la posición más alta y el cable hasta la polea.']),
  summary: 'Con agarre fijo y cable vertical, el brazo de momento en el hombro es la separación horizontal mano–hombro.',
  params: [
    P.upperArm(),
    P.forearm(),
    P.load('Masa seleccionada en la pila (total)', 50),
    { key: 'grip', label: 'Semiancho de agarre (línea media–mano)', kind: 'length', default: 0.4, min: 0.15, max: 0.6 },
    { key: 'y0', label: 'Altura inicial de la mano sobre el hombro', kind: 'length', default: 0.56, min: 0.2, max: 0.65 },
    P.angle('end', 'Abducción final del hombro (°)', 47, 0, 150),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Jalón al pecho', FRONT, 'jalon-pecho', p);
    const { sh } = frontalBase(b);
    const hand: V2 = [p.grip, p.y0];
    const sols = [circleIntersect(sh, p.Lu, hand, p.Lf, 1), circleIntersect(sh, p.Lu, hand, p.Lf, -1)].filter(Boolean) as V2[];
    const elbow = sols.sort((a, c) => c[0] - a[0])[0] ?? polar(sh, 60, p.Lu);
    b.joint('codo', 'Codo', elbow, conv('Flexión', 'Extensión', 1, 0, 90, { positive: MUSCLES.elbowFlex, negative: MUSCLES.elbowExt }));
    b.point('mano', 'Mano (barra)', hand);
    b.point('polea', 'Polea alta', [0, p.y0 + 0.9]);
    b.seg('brazo', 'Brazo', 'hombro', 'codo');
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.force('cable', 'Cable (mitad de la carga por brazo)', 'cable', atNode('mano'), UP, mass(p.m, 0.5));
    const abd0 = angDeg(sh, elbow) + 90;
    b.driver('brazo', 'joint', [
      [0, abd0],
      [1, p.end],
    ]);
    b.constraint('Mano en la vertical del agarre', 'mano', { kind: 'x', x: p.grip }, ['antebrazo']);
    b.ref('Barra', [-p.grip - 0.12, p.y0], [p.grip + 0.12, p.y0]);
    b.angle({ kind: 'segRef', segmentId: b.segId('brazo'), ref: 'vertical' });
    b.angle({ kind: 'three', a: b.id('hombro'), vertex: b.id('codo'), b: b.id('mano') });
    b.silhouette({ tronco: 0.3, cintura: 0.1, brazo: 0.09, antebrazo: 0.075 }, { node: 'c7', awayFrom: 'pelvis', dist: 0.2, r: 0.1 });
    return b.finish({
      root: 'pelvis',
      analysisJoint: 'hombro',
      analysisForce: 'cable',
      displayJoint: 'hombro',
      startLabel: 'Brazos arriba',
      endLabel: 'Barra al pecho',
      mainLoadN: weight(p.m) * 0.5,
      notes:
        'Agarre simétrico: cada mano recibe la mitad de la tensión del cable, vertical hacia arriba (polea ideal). La mano baja por la vertical del agarre. ' +
        'El brazo de momento en el hombro es la distancia horizontal entre la mano y el hombro, constante si el agarre no cambia: el momento abductor externo ' +
        'no varía durante el recorrido y lo vencen los aductores. El ancho de agarre es lo que cambia ese brazo de momento. No modela el movimiento de la escápula.',
    });
  },
};

// ─────────────────────────── PLANO TRANSVERSAL ───────────────────────────

const TOP: ViewSpec = { plane: 'transversal', camera: 'cenital', text: 'Plano transversal, vista cenital (anterior hacia arriba)' };
const topTips = (extra: string[] = []) => [
  'Cámara cenital: encima del hombro, apuntando hacia abajo (trípode con brazo horizontal o soporte en el techo).',
  'Gira la imagen para que la parte superior apunte hacia delante del deportista.',
  ...extra,
  TIP_TRIPOD,
];

function topBase(b: ScenarioBuilder) {
  b.point('centro', 'Centro del tronco', [0, 0]);
  b.point('hombro-izq', 'Hombro izquierdo', [-0.18, 0]);
  b.seg('hombros-izq', 'Cintura escapular izquierda', 'centro', 'hombro-izq');
}

const externalRotation: ExerciseTemplate = {
  id: 'rotacion-externa-polea',
  name: 'Rotación externa de hombro en polea',
  group: 'Hombro',
  plane: 'transversal',
  camera: 'cenital',
  viewText: TOP.text,
  action: 'Rotación externa de hombro (codo a 90° junto al tronco)',
  muscles: {
    primary: ['Infraespinoso', 'Redondo menor'],
    synergists: ['Deltoides posterior', 'Supraespinoso'],
    stabilizers: ['Romboides y trapecio medio', 'Core'],
  },
  cameraTips: topTips(['Codo a 90° y pegado al cuerpo: así el antebrazo gira en un plano horizontal alrededor del eje del húmero.', 'Encuadra la polea para ver la dirección del cable.']),
  summary: 'El cable lateral cambia de ángulo respecto al antebrazo: el momento es máximo con el antebrazo perpendicular al cable.',
  params: [
    { key: 'Lf', label: 'Codo–centro de agarre', kind: 'length', default: 0.3, min: 0.15, max: 0.45 },
    P.load('Masa seleccionada en la pila', 5),
    { key: 'px', label: 'Polea: distancia lateral al codo (− hacia la izquierda)', kind: 'length', default: -1.1, min: -2.5, max: 2.5 },
    { key: 'py', label: 'Polea: distancia anterior al codo', kind: 'length', default: 0.35, min: -1.5, max: 2 },
    P.angle('start', 'Rotación inicial (°, − = rotación interna)', -40, -90, 90),
    P.angle('end', 'Rotación externa final (°)', 70, -90, 120),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Rotación externa en polea', TOP, 'rotacion-externa-polea', p);
    topBase(b);
    const axis: V2 = [0.2, 0];
    b.joint('hombro', 'Hombro (eje longitudinal del húmero, en el codo)', axis, conv('Rotación externa', 'Rotación interna', -1, 90, 0, { positive: MUSCLES.shoulderER, negative: MUSCLES.shoulderIR }));
    b.seg('hombros', 'Cintura escapular derecha', 'centro', 'hombro');
    b.point('mano', 'Mano (agarre)', polar(axis, 90 - p.start, p.Lf));
    b.seg('antebrazo', 'Antebrazo', 'hombro', 'mano');
    b.point('polea', 'Polea', [axis[0] + p.px, axis[1] + p.py]);
    b.force('cable', 'Cable', 'cable', atNode('mano'), { kind: 'toward', nodeId: b.id('polea') }, mass(p.m));
    b.driver('antebrazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'segForce', segmentId: b.segId('antebrazo'), forceId: b.forceId('cable') });
    b.silhouette({ antebrazo: 0.075 }, { node: 'centro', dist: 0, r: 0.1 }, { node: 'centro', rx: 0.24, ry: 0.12 });
    return b.finish({
      root: 'centro',
      analysisJoint: 'hombro',
      analysisForce: 'cable',
      displayJoint: 'hombro',
      startLabel: 'Rotación interna',
      endLabel: 'Rotación externa',
      mainLoadN: weight(p.m),
      notes:
        'Vista desde arriba con el brazo vertical junto al tronco: el eje de rotación del hombro (eje longitudinal del húmero) es perpendicular a la imagen ' +
        'y pasa por el codo. El antebrazo gira en el plano transversal y el cable tira hacia la polea (polea ideal, tensión = m·g₀). ' +
        'El momento externo tiende a la rotación interna; lo vencen los rotadores externos. El brazo de momento es la distancia del eje a la línea del cable.',
    });
  },
};

const cableFly: ExerciseTemplate = {
  id: 'aperturas-polea',
  name: 'Aperturas en polea a la altura del hombro',
  group: 'Pecho y hombro',
  plane: 'transversal',
  camera: 'cenital',
  viewText: TOP.text,
  action: 'Aducción horizontal de hombro',
  muscles: {
    primary: ['Pectoral mayor'],
    synergists: ['Deltoides anterior', 'Coracobraquial', 'Bíceps braquial (cabeza corta)'],
    stabilizers: ['Serrato anterior', 'Manguito rotador', 'Core'],
  },
  cameraTips: topTips(['Poleas a la altura de los hombros: los brazos se mueven en un plano horizontal.', 'Encuadra la polea del lado analizado.']),
  summary: 'El momento depende del ángulo entre brazo y cable: es máximo cuando son perpendiculares y baja cuando el cable se alinea con el brazo.',
  params: [
    { key: 'Lu', label: 'Brazo (hombro–codo)', kind: 'length', default: 0.3, min: 0.15, max: 0.45 },
    { key: 'Lf', label: 'Codo–centro de agarre', kind: 'length', default: 0.32, min: 0.15, max: 0.45 },
    P.load('Masa seleccionada en la pila', 10),
    P.angle('elbow', 'Flexión fija del codo (°)', 20, 0, 60),
    { key: 'px', label: 'Polea: distancia lateral al hombro', kind: 'length', default: 1.1, min: 0.3, max: 2.5 },
    { key: 'py', label: 'Polea: distancia anterior al hombro (− detrás)', kind: 'length', default: -0.3, min: -1.5, max: 1 },
    P.angle('start', 'Aducción horizontal inicial (°, − detrás del plano frontal)', -15, -60, 60),
    P.angle('end', 'Aducción horizontal final (°)', 85, 0, 130),
  ],
  build: (p) => {
    const b = new ScenarioBuilder('Aperturas en polea', TOP, 'aperturas-polea', p);
    topBase(b);
    const sh: V2 = [0.18, 0];
    b.joint('hombro', 'Hombro', sh, conv('Aducción horizontal', 'Abducción horizontal', 1, 0, 0, { positive: MUSCLES.shoulderHAdd, negative: MUSCLES.shoulderHAbd }));
    b.seg('hombros', 'Cintura escapular derecha', 'centro', 'hombro');
    const elbow = polar(sh, p.start, p.Lu);
    b.joint('codo', 'Codo (flexión fija)', elbow, conv('Flexión', 'Extensión', 1, 0, 0, { positive: MUSCLES.elbowFlex, negative: MUSCLES.elbowExt }));
    b.point('mano', 'Mano (agarre)', polar(elbow, p.start + p.elbow, p.Lf));
    b.seg('brazo', 'Brazo', 'hombro', 'codo');
    b.seg('antebrazo', 'Antebrazo', 'codo', 'mano');
    b.point('polea', 'Polea', [sh[0] + p.px, sh[1] + p.py]);
    b.force('cable', 'Cable', 'cable', atNode('mano'), { kind: 'toward', nodeId: b.id('polea') }, mass(p.m));
    b.driver('brazo', 'joint', [
      [0, p.start],
      [1, p.end],
    ]);
    b.angle({ kind: 'segForce', segmentId: b.segId('brazo'), forceId: b.forceId('cable') });
    b.silhouette({ brazo: 0.09, antebrazo: 0.075 }, { node: 'centro', dist: 0, r: 0.1 }, { node: 'centro', rx: 0.24, ry: 0.12 });
    return b.finish({
      root: 'centro',
      analysisJoint: 'hombro',
      analysisForce: 'cable',
      displayJoint: 'hombro',
      startLabel: 'Brazos abiertos',
      endLabel: 'Brazos al frente',
      mainLoadN: weight(p.m),
      notes:
        'Vista desde arriba con los brazos a la altura de los hombros: el eje de la aducción horizontal es vertical y pasa por el hombro. ' +
        'El codo mantiene una flexión fija. El cable tira hacia la polea (polea ideal): el brazo de momento es la distancia del hombro a la línea del cable, ' +
        'máxima cuando el brazo queda perpendicular al cable y nula si la línea del cable pasa por el hombro. El momento externo tiende a la abducción horizontal ' +
        'y lo vencen los aductores horizontales (pectoral mayor, deltoides anterior).',
    });
  },
};

export const TEMPLATES: ExerciseTemplate[] = [
  curlDumbbell,
  curlCable,
  tricepsPushdown,
  tricepsOverhead,
  benchPress,
  militaryPress,
  squat,
  rdl,
  legExtension,
  legCurl,
  hipThrust,
  lateralRaise,
  latPulldown,
  externalRotation,
  cableFly,
];

export const PLANE_ORDER: AnatomicalPlane[] = ['sagital', 'frontal', 'transversal'];

export function templatesByPlane(plane: AnatomicalPlane): ExerciseTemplate[] {
  return TEMPLATES.filter((t) => t.plane === plane);
}

export function templateById(id: string | undefined): ExerciseTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function defaultParams(t: ExerciseTemplate): Record<string, number> {
  return Object.fromEntries(t.params.map((p) => [p.key, p.default]));
}

export function buildTemplate(id: string, params?: Record<string, number>) {
  const t = templateById(id);
  if (!t) throw new Error(`Plantilla desconocida: ${id}`);
  return t.build({ ...defaultParams(t), ...(params ?? {}) });
}
