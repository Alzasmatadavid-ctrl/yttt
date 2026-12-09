/**
 * Grupos musculares que producen cada acción articular. Se usan para indicar qué grupo
 * genera el momento interno necesario. Es una referencia anatómica general (músculos
 * motores principales), no un cálculo de la activación de cada músculo.
 */
import type { MuscleGroup } from './model';

const g = (group: string, ...muscles: string[]): MuscleGroup => ({ group, muscles });

export const MUSCLES = {
  elbowFlex: g('Flexores del codo', 'Bíceps braquial', 'Braquial', 'Braquiorradial'),
  elbowExt: g('Extensores del codo', 'Tríceps braquial', 'Ancóneo'),
  shoulderFlex: g('Flexores del hombro', 'Deltoides anterior', 'Pectoral mayor (porción clavicular)', 'Coracobraquial', 'Bíceps braquial (cabeza larga)'),
  shoulderExt: g('Extensores del hombro', 'Dorsal ancho', 'Redondo mayor', 'Deltoides posterior', 'Tríceps braquial (cabeza larga)'),
  shoulderFlexPress: g('Flexores y aductores horizontales del hombro', 'Pectoral mayor', 'Deltoides anterior', 'Coracobraquial'),
  shoulderAbd: g('Abductores del hombro', 'Deltoides (porción media)', 'Supraespinoso'),
  shoulderAdd: g('Aductores del hombro', 'Dorsal ancho', 'Redondo mayor', 'Pectoral mayor (porción esternocostal)'),
  shoulderER: g('Rotadores externos del hombro', 'Infraespinoso', 'Redondo menor', 'Deltoides posterior'),
  shoulderIR: g('Rotadores internos del hombro', 'Subescapular', 'Pectoral mayor', 'Dorsal ancho', 'Redondo mayor'),
  shoulderHAdd: g('Aductores horizontales del hombro', 'Pectoral mayor', 'Deltoides anterior', 'Coracobraquial'),
  shoulderHAbd: g('Abductores horizontales del hombro', 'Deltoides posterior', 'Infraespinoso', 'Redondo menor'),
  hipFlex: g('Flexores de la cadera', 'Iliopsoas', 'Recto femoral', 'Tensor de la fascia lata', 'Sartorio'),
  hipExt: g('Extensores de la cadera', 'Glúteo mayor', 'Isquiosurales', 'Aductor mayor (porción posterior)'),
  kneeFlex: g('Flexores de la rodilla', 'Isquiosurales (bíceps femoral, semitendinoso y semimembranoso)', 'Gastrocnemio'),
  kneeExt: g('Extensores de la rodilla', 'Cuádriceps (recto femoral y vastos)'),
  ankleDF: g('Dorsiflexores del tobillo', 'Tibial anterior', 'Extensores de los dedos'),
  anklePF: g('Flexores plantares del tobillo', 'Sóleo', 'Gastrocnemio'),
} as const satisfies Record<string, MuscleGroup>;
