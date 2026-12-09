/**
 * Trazas de los planos anatómicos sobre la imagen según la posición de la cámara.
 * Ejes corporales: anterior (a), superior (s) y derecho (r), con r = a × s.
 * El eje +z de la escena apunta hacia la cámara.
 */
import type { CameraView } from './model';
import type { V2 } from './vector';
import { fromAngle } from './vector';

export interface PlaneTraces {
  /** Dirección (unitaria) del eje corporal principal en la imagen. */
  p: V2;
  /** Dirección perpendicular en la imagen. */
  q: V2;
  pPos: string;
  pNeg: string;
  qPos: string;
  qNeg: string;
  /** Plano cuya traza es la recta en la dirección p (separa los semiplanos ±q). */
  traceAlongP: string;
  /** Plano cuya traza es la recta en la dirección q (separa los semiplanos ±p). */
  traceAlongQ: string;
  /** Plano que coincide con el plano de la imagen. */
  imagePlane: string;
}

const rotCW = (v: V2): V2 => [v[1], -v[0]];
const rotCCW = (v: V2): V2 => [-v[1], v[0]];

export function planeTraces(camera: CameraView, angle: number): PlaneTraces {
  const p = fromAngle(angle);
  switch (camera) {
    case 'lateral-derecha':
      // r = +z  ⇒  a = s × r = s girado −90°.
      return { p, q: rotCW(p), pPos: 'Superior', pNeg: 'Inferior', qPos: 'Anterior', qNeg: 'Posterior', traceAlongP: 'Plano frontal', traceAlongQ: 'Plano transversal', imagePlane: 'Plano sagital' };
    case 'lateral-izquierda':
      return { p, q: rotCCW(p), pPos: 'Superior', pNeg: 'Inferior', qPos: 'Anterior', qNeg: 'Posterior', traceAlongP: 'Plano frontal', traceAlongQ: 'Plano transversal', imagePlane: 'Plano sagital' };
    case 'frontal':
      // a = +z  ⇒  r = a × s = s girado +90°.
      return { p, q: rotCCW(p), pPos: 'Superior', pNeg: 'Inferior', qPos: 'Derecha', qNeg: 'Izquierda', traceAlongP: 'Plano sagital medio', traceAlongQ: 'Plano transversal', imagePlane: 'Plano frontal' };
    case 'posterior':
      return { p, q: rotCW(p), pPos: 'Superior', pNeg: 'Inferior', qPos: 'Derecha', qNeg: 'Izquierda', traceAlongP: 'Plano sagital medio', traceAlongQ: 'Plano transversal', imagePlane: 'Plano frontal' };
    case 'cenital':
      // s = +z, p = a  ⇒  r = a × s = a girado −90°.
      return { p, q: rotCW(p), pPos: 'Anterior', pNeg: 'Posterior', qPos: 'Derecha', qNeg: 'Izquierda', traceAlongP: 'Plano sagital', traceAlongQ: 'Plano frontal', imagePlane: 'Plano transversal' };
  }
}
