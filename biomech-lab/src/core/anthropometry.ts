/**
 * Modelo antropométrico EXPLÍCITO y opcional para estimar el peso de segmentos corporales.
 * Fuente: datos de Dempster (1955) recopilados en Winter, D. A. (2009),
 * «Biomechanics and Motor Control of Human Movement», 4.ª ed., tabla 4.1.
 * La app no aplica estos valores por defecto: sólo se usan si el usuario los elige
 * e introduce su masa corporal.
 */
export interface SegmentAnthro {
  id: string;
  name: string;
  /** Extremo proximal / distal según la definición de la tabla. */
  proximal: string;
  distal: string;
  /** Masa del segmento / masa corporal total. */
  massFraction: number;
  /** Posición del centro de masas desde el extremo proximal (fracción de la longitud). */
  comFromProximal: number;
}

export const DEMPSTER_WINTER: SegmentAnthro[] = [
  { id: 'hand', name: 'Mano', proximal: 'eje de la muñeca', distal: 'nudillo II del dedo medio', massFraction: 0.006, comFromProximal: 0.506 },
  { id: 'forearm', name: 'Antebrazo', proximal: 'eje del codo', distal: 'estiloides cubital', massFraction: 0.016, comFromProximal: 0.43 },
  { id: 'upperArm', name: 'Brazo', proximal: 'eje glenohumeral', distal: 'eje del codo', massFraction: 0.028, comFromProximal: 0.436 },
  { id: 'forearmHand', name: 'Antebrazo y mano', proximal: 'eje del codo', distal: 'estiloides cubital', massFraction: 0.022, comFromProximal: 0.682 },
  { id: 'totalArm', name: 'Miembro superior completo', proximal: 'articulación glenohumeral', distal: 'estiloides cubital', massFraction: 0.05, comFromProximal: 0.53 },
  { id: 'foot', name: 'Pie', proximal: 'maléolo lateral', distal: 'cabeza del metatarsiano II', massFraction: 0.0145, comFromProximal: 0.5 },
  { id: 'leg', name: 'Pierna', proximal: 'cóndilos femorales', distal: 'maléolo medial', massFraction: 0.0465, comFromProximal: 0.433 },
  { id: 'thigh', name: 'Muslo', proximal: 'trocánter mayor', distal: 'cóndilos femorales', massFraction: 0.1, comFromProximal: 0.433 },
  { id: 'footLeg', name: 'Pierna y pie', proximal: 'cóndilos femorales', distal: 'maléolo medial', massFraction: 0.061, comFromProximal: 0.606 },
  { id: 'totalLeg', name: 'Miembro inferior completo', proximal: 'trocánter mayor', distal: 'maléolo medial', massFraction: 0.161, comFromProximal: 0.447 },
  { id: 'hat', name: 'Cabeza, brazos y tronco (HAT)', proximal: 'trocánter mayor', distal: 'articulación glenohumeral', massFraction: 0.678, comFromProximal: 0.626 },
];

export const ANTHRO_SOURCE =
  'Dempster (1955), recopilado en Winter, D. A. (2009). Biomechanics and Motor Control of Human Movement (4.ª ed.), tabla 4.1.';
