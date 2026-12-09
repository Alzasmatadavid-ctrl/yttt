/**
 * Modelo de datos de un escenario biomecánico (todo en SI: m, N, kg, rad).
 * Convención de ejes del plano: x hacia la derecha, y hacia arriba.
 * Rotación positiva (momento positivo): antihoraria, es decir +z saliendo del plano.
 */
import type { UnitSystem } from './units';
import { DEFAULT_UNITS } from './units';

export type Id = string;

export type NodeKind = 'joint' | 'point';

/** Convención anatómica de una articulación para traducir el sentido de giro. */
export interface JointConvention {
  /** Nombre de la acción con ángulo positivo (p. ej. «Flexión»). */
  positiveLabel: string;
  /** Nombre de la acción opuesta (p. ej. «Extensión»). */
  negativeLabel: string;
  /**
   * +1: la acción positiva es un giro antihorario del segmento distal respecto al proximal.
   * −1: la acción positiva es horaria.
   */
  positiveSense: 1 | -1;
  /** Ángulo relativo (distal − proximal, rad) que corresponde a 0° anatómico. */
  zeroOffset: number;
  /** Centro del intervalo de representación del ángulo (rad). */
  wrapCenter: number;
  /** Grupos musculares que producen cada acción (para indicar qué grupo genera el momento interno). */
  muscles?: { positive?: MuscleGroup; negative?: MuscleGroup };
}

/** Grupo muscular que produce una acción articular. */
export interface MuscleGroup {
  /** Nombre del grupo (p. ej. «Flexores del codo»). */
  group: string;
  /** Músculos principales del grupo. */
  muscles: string[];
}

export interface BNode {
  id: Id;
  name: string;
  kind: NodeKind;
  /** Posición en la pose base (m). */
  x: number;
  y: number;
  joint?: JointConvention;
}

export interface Segment {
  id: Id;
  name: string;
  a: Id;
  b: Id;
}

export type ForceType = 'load' | 'cable' | 'machine' | 'reaction' | 'segmentWeight' | 'muscle' | 'custom';

export type ForceAttachment =
  | { kind: 'node'; nodeId: Id }
  /** t ∈ [0, 1] desde el nodo `a` hacia el `b` del segmento; offset perpendicular (m, + a la izquierda de a→b). */
  | { kind: 'segment'; segmentId: Id; t: number; offset?: number }
  | { kind: 'free'; x: number; y: number };

export type ForceDirection =
  /** Ángulo fijo en el plano (rad desde +x, antihorario). La gravedad es −π/2. */
  | { kind: 'absolute'; angle: number }
  /** Dirigida desde el punto de aplicación hacia un nodo (polea, origen muscular…). */
  | { kind: 'toward'; nodeId: Id }
  /** Ángulo relativo a la dirección a→b de un segmento (rota con él, p. ej. almohadilla de máquina). */
  | { kind: 'relative'; angle: number; segmentId?: Id };

export type ForceMagnitude =
  /** Magnitud introducida directamente (N). */
  | { kind: 'force'; value: number }
  /** Peso de una masa: F = m · g₀ · factor (factor de transmisión de la polea, 1 por defecto). */
  | { kind: 'mass'; mass: number; factor: number }
  /**
   * Magnitud desconocida que se resuelve por equilibrio estático de momentos (ΣM = 0) respecto a `pivotNodeId`.
   * scope «subtree»: fuerzas externas que actúan sobre el lado distal de esa articulación (p. ej. un músculo).
   * scope «all»: todas las fuerzas externas de magnitud conocida (p. ej. una reacción de apoyo).
   */
  | { kind: 'equilibrium'; pivotNodeId: Id; scope: 'subtree' | 'all' };

export interface Force {
  id: Id;
  name: string;
  type: ForceType;
  /** Interna (músculo) o externa (cargas, cables, máquinas, reacciones). */
  internal: boolean;
  attach: ForceAttachment;
  dir: ForceDirection;
  mag: ForceMagnitude;
  /** Mostrar la línea de acción de esta fuerza. */
  showLine: boolean;
}

export type AngleMeasure =
  | { id: Id; kind: 'three'; a: Id; vertex: Id; b: Id }
  | { id: Id; kind: 'segForce'; segmentId: Id; forceId: Id }
  | { id: Id; kind: 'segRef'; segmentId: Id; ref: 'horizontal' | 'vertical' }
  /** Ángulo entre las direcciones de dos segmentos (aunque no compartan articulación). */
  | { id: Id; kind: 'segSeg'; a: Id; b: Id };

export type DistanceMeasure =
  | { id: Id; kind: 'nodes'; a: Id; b: Id }
  | { id: Id; kind: 'nodeForceLine'; nodeId: Id; forceId: Id }
  | { id: Id; kind: 'nodeSegmentLine'; nodeId: Id; segmentId: Id };

/** Línea de referencia (suelo, banco, vertical…), dibujada en blanco. */
export interface RefLine {
  id: Id;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DriverKey {
  /** Posición en el recorrido, 0..1. */
  t: number;
  /** Ángulo (rad): anatómico de la articulación (modo «joint») o absoluto del segmento (modo «absolute»). */
  angle: number;
}

/** Controla el ángulo de un segmento a lo largo del recorrido (lo hace girar con todo lo que cuelga de él). */
export interface Driver {
  id: Id;
  segmentId: Id;
  mode: 'joint' | 'absolute';
  keys: DriverKey[];
}

export type ConstraintTarget =
  | { kind: 'x'; x: number }
  | { kind: 'y'; y: number }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number };

/** Restricción cinemática resuelta numéricamente (mínimos cuadrados amortiguados). */
export interface Constraint {
  id: Id;
  name: string;
  nodeId: Id;
  target: ConstraintTarget;
  /** Segmentos cuyo ángulo relativo ajusta el solver. */
  adjust: Id[];
  enabled: boolean;
}

export interface Motion {
  drivers: Driver[];
  constraints: Constraint[];
  /** Articulación cuyo ángulo se muestra en el deslizador (null: mostrar %). */
  displayJointId: Id | null;
  /** Etiquetas de los extremos del recorrido. */
  startLabel: string;
  endLabel: string;
}

export interface AnalysisConfig {
  jointId: Id | null;
  forceId: Id | null;
  /** Anulaciones manuales de inclusión: clave `${jointId}|${forceId}`. */
  include: Record<string, boolean>;
}

export interface Scenario {
  id: Id;
  name: string;
  notes: string;
  templateId?: string;
  templateParams?: Record<string, number>;
  /** Descripción del plano y la vista (texto libre). */
  plane: string;
  /** Plano anatómico en el que se analiza el movimiento. */
  motionPlane: AnatomicalPlane;
  /** Posición de la cámara desde la que se ve (o se grabó) el ejercicio. */
  camera: CameraView;
  /**
   * Trazas de los planos de referencia: centro (m) y dirección en la imagen (rad) del eje corporal principal
   * (superior en vistas laterales, frontal y posterior; anterior en la vista cenital). null = automático.
   */
  guides: { x: number; y: number; angle: number } | null;
  /** Silueta orientativa (sólo visual; no interviene en los cálculos). */
  silhouette: Silhouette | null;
  /** Foto o vídeo de referencia colocado bajo el modelo. */
  media: MediaRef | null;
  nodes: BNode[];
  segments: Segment[];
  forces: Force[];
  angles: AngleMeasure[];
  distances: DistanceMeasure[];
  refs: RefLine[];
  rootId: Id | null;
  analysis: AnalysisConfig;
  motion: Motion;
  /** Escala de dibujo de las flechas: metros de flecha por newton. */
  forceScale: number;
}

export type AnatomicalPlane = 'sagital' | 'frontal' | 'transversal';
export type CameraView = 'lateral-derecha' | 'lateral-izquierda' | 'frontal' | 'posterior' | 'cenital';

export interface PlaneInfo {
  label: string;
  axis: string;
  /** Qué separa el plano y qué movimientos contiene. */
  divides: string;
  actions: string;
  views: CameraView[];
}

export const PLANE_INFO: Record<AnatomicalPlane, PlaneInfo> = {
  sagital: {
    label: 'Plano sagital',
    axis: 'Eje mediolateral',
    divides: 'Divide el cuerpo en mitad derecha e izquierda.',
    actions: 'Flexión y extensión, dorsiflexión y flexión plantar.',
    views: ['lateral-derecha', 'lateral-izquierda'],
  },
  frontal: {
    label: 'Plano frontal',
    axis: 'Eje anteroposterior',
    divides: 'Divide el cuerpo en mitad anterior y posterior.',
    actions: 'Abducción y aducción, inclinación lateral.',
    views: ['posterior', 'frontal'],
  },
  transversal: {
    label: 'Plano transversal',
    axis: 'Eje longitudinal (vertical)',
    divides: 'Divide el cuerpo en mitad superior e inferior.',
    actions: 'Rotación interna y externa, abducción y aducción horizontal.',
    views: ['cenital'],
  },
};

export interface CameraInfo {
  label: string;
  plane: AnatomicalPlane;
  /** Dónde se coloca la cámara respecto al deportista. */
  where: string;
}

export const CAMERA_INFO: Record<CameraView, CameraInfo> = {
  'lateral-derecha': {
    label: 'Lateral derecha',
    plane: 'sagital',
    where: 'A la derecha del deportista, con el eje óptico perpendicular al plano sagital.',
  },
  'lateral-izquierda': {
    label: 'Lateral izquierda',
    plane: 'sagital',
    where: 'A la izquierda del deportista, con el eje óptico perpendicular al plano sagital.',
  },
  frontal: {
    label: 'Frontal (de cara)',
    plane: 'frontal',
    where: 'Delante del deportista, de cara, con el eje óptico perpendicular al plano frontal.',
  },
  posterior: {
    label: 'Posterior (de espaldas)',
    plane: 'frontal',
    where: 'Detrás del deportista, con el eje óptico perpendicular al plano frontal.',
  },
  cenital: {
    label: 'Cenital (desde arriba)',
    plane: 'transversal',
    where: 'Encima del deportista apuntando hacia abajo, con el lado superior de la imagen hacia delante.',
  },
};

/** Silueta orientativa del cuerpo (sólo dibujo). */
export interface Silhouette {
  /** Grosor (m) con el que se dibuja cada segmento. */
  widths: Record<Id, number>;
  /** Cabeza: círculo a `dist` del nodo, alejándose de `awayFromId` (o centrado en el nodo si no se indica). */
  head?: { nodeId: Id; awayFromId?: Id; dist: number; r: number };
  /** Tronco visto desde arriba (vista cenital). */
  ellipse?: { nodeId: Id; rx: number; ry: number };
}

/** Foto o vídeo de referencia colocado en el lienzo. */
export interface MediaRef {
  /** Clave del archivo en el almacén local del navegador. */
  key: string;
  kind: 'image' | 'video';
  name: string;
  /** Tamaño intrínseco (px). */
  w: number;
  h: number;
  /** Centro de la imagen en el lienzo (m), metros por píxel, giro (rad, antihorario) y espejo horizontal. */
  cx: number;
  cy: number;
  mpp: number;
  rot: number;
  flipX: boolean;
  opacity: number;
  /** Vídeo: segundos que corresponden al inicio (t = 0) y al final (t = 1) del recorrido. */
  sync: { t0: number; t1: number } | null;
  /** Vídeo: instante mostrado cuando no está vinculado al recorrido (s). */
  time: number;
}

export interface Project {
  format: 'laboratorio-biomecanica';
  version: 1;
  name: string;
  scenarios: Scenario[];
  activeScenarioId: Id;
  units: UnitSystem;
}

export interface ViewState {
  /** Centro de la vista (m) y zoom (px por m). */
  cx: number;
  cy: number;
  zoom: number;
}

// ---------- identificadores ----------
let counter = 0;
export function uid(prefix: string): Id {
  counter = (counter + 1) % 1_000_000;
  const rnd = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36).slice(-4)}${counter.toString(36)}${rnd}`;
}

// ---------- fábricas ----------
export const DEFAULT_JOINT: JointConvention = {
  positiveLabel: 'Antihorario',
  negativeLabel: 'Horario',
  positiveSense: 1,
  zeroOffset: 0,
  wrapCenter: 0,
};

export function emptyMotion(): Motion {
  return { drivers: [], constraints: [], displayJointId: null, startLabel: 'Inicio', endLabel: 'Final' };
}

export function emptyScenario(name = 'Escenario nuevo'): Scenario {
  return {
    id: uid('esc'),
    name,
    notes: '',
    plane: 'Plano sagital, vista lateral derecha',
    motionPlane: 'sagital',
    camera: 'lateral-derecha',
    guides: null,
    silhouette: null,
    media: null,
    nodes: [],
    segments: [],
    forces: [],
    angles: [],
    distances: [],
    refs: [],
    rootId: null,
    analysis: { jointId: null, forceId: null, include: {} },
    motion: emptyMotion(),
    forceScale: 0.002,
  };
}

export function emptyProject(scenarios?: Scenario[]): Project {
  const list = scenarios && scenarios.length ? scenarios : [emptyScenario()];
  return {
    format: 'laboratorio-biomecanica',
    version: 1,
    name: 'Proyecto de biomecánica',
    scenarios: list,
    activeScenarioId: list[0].id,
    units: { ...DEFAULT_UNITS },
  };
}

export const FORCE_TYPE_LABEL: Record<ForceType, string> = {
  load: 'Carga (peso libre)',
  cable: 'Cable / polea',
  machine: 'Máquina (almohadilla)',
  reaction: 'Reacción de apoyo',
  segmentWeight: 'Peso segmentario',
  muscle: 'Fuerza muscular',
  custom: 'Fuerza genérica',
};

export const FORCE_TYPE_INTERNAL: Record<ForceType, boolean> = {
  load: false,
  cable: false,
  machine: false,
  reaction: false,
  segmentWeight: false,
  muscle: true,
  custom: false,
};

export function nodeById(sc: Scenario, id: Id | null | undefined): BNode | undefined {
  return id ? sc.nodes.find((n) => n.id === id) : undefined;
}
export function segById(sc: Scenario, id: Id | null | undefined): Segment | undefined {
  return id ? sc.segments.find((s) => s.id === id) : undefined;
}
export function forceById(sc: Scenario, id: Id | null | undefined): Force | undefined {
  return id ? sc.forces.find((f) => f.id === id) : undefined;
}

/** Completa los campos que falten en un escenario importado (versiones anteriores o archivos editados a mano). */
export function normalizeScenario(raw: Partial<Scenario> & { id?: Id }): Scenario {
  const base = emptyScenario(raw.name ?? 'Escenario');
  const sc: Scenario = {
    ...base,
    ...raw,
    id: raw.id ?? base.id,
    analysis: { ...base.analysis, ...(raw.analysis ?? {}), include: { ...(raw.analysis?.include ?? {}) } },
    motion: { ...base.motion, ...(raw.motion ?? {}) },
  };
  sc.nodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  sc.segments = Array.isArray(raw.segments) ? raw.segments : [];
  sc.forces = Array.isArray(raw.forces) ? raw.forces.map((f) => ({ ...f, showLine: f.showLine ?? true })) : [];
  sc.angles = Array.isArray(raw.angles) ? raw.angles : [];
  sc.distances = Array.isArray(raw.distances) ? raw.distances : [];
  sc.refs = Array.isArray(raw.refs) ? raw.refs : [];
  if (!PLANE_INFO[sc.motionPlane]) sc.motionPlane = 'sagital';
  if (!CAMERA_INFO[sc.camera]) sc.camera = PLANE_INFO[sc.motionPlane].views[0];
  if (!(sc.forceScale > 0)) sc.forceScale = 0.002;
  delete (sc as Partial<Scenario> & { view?: unknown }).view;
  return sc;
}
