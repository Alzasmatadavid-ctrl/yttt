import { describe, expect, it } from 'vitest';
import { planeTraces } from './planes';

const close = (v: [number, number], x: number, y: number) => {
  expect(v[0]).toBeCloseTo(x, 12);
  expect(v[1]).toBeCloseTo(y, 12);
};

describe('trazas de los planos según la cámara', () => {
  it('vista lateral derecha de pie: anterior a la derecha, traza vertical del plano frontal', () => {
    const t = planeTraces('lateral-derecha', Math.PI / 2);
    close(t.p, 0, 1);
    close(t.q, 1, 0);
    expect(t.qPos).toBe('Anterior');
    expect(t.traceAlongP).toBe('Plano frontal');
    expect(t.imagePlane).toBe('Plano sagital');
  });
  it('supino con la cabeza a la izquierda (press banca): anterior hacia arriba', () => {
    const t = planeTraces('lateral-derecha', Math.PI);
    close(t.q, 0, 1);
  });
  it('prono con la cabeza a la derecha (curl femoral): anterior hacia abajo', () => {
    const t = planeTraces('lateral-derecha', 0);
    close(t.q, 0, -1);
  });
  it('vistas frontal y posterior: la derecha del deportista cambia de lado', () => {
    close(planeTraces('frontal', Math.PI / 2).q, -1, 0);
    close(planeTraces('posterior', Math.PI / 2).q, 1, 0);
  });
  it('vista cenital: anterior arriba y derecha a la derecha', () => {
    const t = planeTraces('cenital', Math.PI / 2);
    close(t.q, 1, 0);
    expect(t.traceAlongP).toBe('Plano sagital');
    expect(t.traceAlongQ).toBe('Plano frontal');
  });
});
