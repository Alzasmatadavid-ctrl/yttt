/**
 * Momento de una fuerza en 3D: M = r × F (vector).
 * Momento respecto a un eje que pasa por O con dirección û: M_eje = (r × F) · û.
 */
import type { V3 } from './vector';
import { angleBetween3, cross3, dot3, len3, normalize3, scale3, sub3 } from './vector';

export interface Force3D {
  id: string;
  name: string;
  point: V3; // m
  F: V3; // N
}

export interface Moment3DResult {
  r: V3;
  rLen: number;
  F: number;
  M: V3;
  Mmag: number;
  /** Dirección unitaria del vector momento (eje instantáneo de giro según la regla de la mano derecha). */
  Mdir: V3 | null;
  /** Ángulo entre r y F (rad). */
  theta: number;
  /** Distancia perpendicular de O a la línea de acción: |r × F| / |F|. */
  dPerp: number;
  /** Componente del momento sobre el eje articular (si se define). */
  Maxis: number | null;
  /** Brazo de momento respecto al eje: |M_eje| / |F⊥| (F⊥: componente de F perpendicular al eje). */
  dAxis: number | null;
  Fperp: number | null;
}

export function moment3D(origin: V3, point: V3, F: V3, axis?: V3 | null): Moment3DResult {
  const r = sub3(point, origin);
  const M = cross3(r, F);
  const Mmag = len3(M);
  const Fm = len3(F);
  const rLen = len3(r);
  const res: Moment3DResult = {
    r,
    rLen,
    F: Fm,
    M,
    Mmag,
    Mdir: Mmag > 1e-12 ? normalize3(M) : null,
    theta: rLen > 1e-12 && Fm > 1e-12 ? angleBetween3(r, F) : 0,
    dPerp: Fm > 1e-12 ? Mmag / Fm : 0,
    Maxis: null,
    dAxis: null,
    Fperp: null,
  };
  if (axis && len3(axis) > 1e-12) {
    const u = normalize3(axis);
    res.Maxis = dot3(M, u);
    const Fpar = scale3(u, dot3(F, u));
    const Fperp = len3(sub3(F, Fpar));
    res.Fperp = Fperp;
    res.dAxis = Fperp > 1e-12 ? Math.abs(res.Maxis) / Fperp : 0;
  }
  return res;
}

export function sumMoments(origin: V3, forces: Force3D[], axis?: V3 | null) {
  let M: V3 = [0, 0, 0];
  const items = forces.map((f) => {
    const m = moment3D(origin, f.point, f.F, axis);
    M = [M[0] + m.M[0], M[1] + m.M[1], M[2] + m.M[2]];
    return { force: f, result: m };
  });
  const Mmag = len3(M);
  let Maxis: number | null = null;
  if (axis && len3(axis) > 1e-12) Maxis = dot3(M, normalize3(axis));
  return { items, M, Mmag, Mdir: Mmag > 1e-12 ? normalize3(M) : null, Maxis };
}
