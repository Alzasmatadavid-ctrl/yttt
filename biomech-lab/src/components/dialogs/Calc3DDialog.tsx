import { useRef, useState } from 'react';
import { Dialog, NumField, Check, Section, Kv, TextField } from '../ui';
import { useStore } from '../../state/store';
import { useModel } from '../../state/model';
import type { V3 } from '../../core/vector';
import type { Force3D } from '../../core/moment3d';
import { moment3D, sumMoments } from '../../core/moment3d';
import { fmtNum } from '../../core/units';

const AXES = ['x', 'y', 'z'] as const;

const setAt = (v: V3, i: number, x: number): V3 => {
  const c: V3 = [...v];
  c[i] = x;
  return c;
};

export function Calc3DDialog() {
  const { ja, fmt } = useModel();
  const toast = useStore((s) => s.toast);
  const close = () => useStore.getState().openDialog(null);
  const seq = useRef(1);
  const newId = () => `f3_${seq.current++}`;
  const [origin, setOrigin] = useState<V3>([0, 0, 0]);
  const [useAxis, setUseAxis] = useState(false);
  const [axis, setAxis] = useState<V3>([0, 0, 1]);
  const [forces, setForces] = useState<Force3D[]>(() => [{ id: newId(), name: 'Fuerza 1', point: [0.3, 0, 0], F: [0, -98.0665, 0] }]);
  const [imported, setImported] = useState(false);

  const axisV: V3 | null = useAxis ? axis : null;
  const total = sumMoments(origin, forces, axisV);
  const patch = (id: string, f: (x: Force3D) => Force3D) => setForces((xs) => xs.map((x) => (x.id === id ? f(x) : x)));

  const n3 = (v: number) => fmtNum(v, 3, fmt.units.decimalComma);
  const p3 = (v: number) => (v < 0 ? `(${n3(v)})` : n3(v));
  const vecS = (v: V3, f: (x: number) => string) => `(${v.map(f).join('; ')})`;

  const importFrom2D = () => {
    if (!ja) {
      toast('No hay una articulación analizada en el escenario 2D.', 'error');
      return;
    }
    // Sólo fuerzas externas incluidas y válidas: el momento externo es el de las cargas sobre la parte distal.
    const list = ja.forces.filter((f) => f.included && f.valid && !f.internal);
    setOrigin([ja.O[0], ja.O[1], 0]);
    setForces(list.map((f) => ({ id: newId(), name: f.name, point: [f.point[0], f.point[1], 0], F: [f.Fvec[0], f.Fvec[1], 0] })));
    setImported(true);
    toast(`Importadas ${list.length} fuerzas externas del escenario 2D`);
  };

  return (
    <Dialog
      title="Calculadora de momentos 3D"
      size="mid"
      onClose={close}
      headExtra={
        <button type="button" className="btn sm" onClick={importFrom2D}>
          Importar del escenario 2D
        </button>
      }
      footer={
        <button type="button" className="btn primary" onClick={close}>
          Cerrar
        </button>
      }
    >
      {imported && (
        <p className="note">
          Importado con z = 0: el momento resulta M = (0, 0, Mz) y coincide con el resultado 2D. Sólo se importan las fuerzas externas incluidas en el análisis.
        </p>
      )}
      <Section title="Origen O (eje de giro)">
        <div className="grid3">
          {AXES.map((a, i) => (
            <NumField key={a} label={a} kind="length" value={origin[i]} onCommit={(v) => setOrigin(setAt(origin, i, v))} />
          ))}
        </div>
        <Check label="Usar eje articular" checked={useAxis} onChange={setUseAxis} />
        {useAxis && (
          <>
            <div className="grid3">
              {AXES.map((a, i) => (
                <NumField key={a} label={`û ${a}`} value={axis[i]} digits={4} onCommit={(v) => setAxis(setAt(axis, i, v))} />
              ))}
            </div>
            <p className="note">Se normaliza el vector del eje; no hace falta que tenga módulo 1.</p>
          </>
        )}
      </Section>

      <Section
        title="Fuerzas"
        aside={
          <button type="button" className="btn sm" onClick={() => setForces((xs) => [...xs, { id: newId(), name: `Fuerza ${xs.length + 1}`, point: [0, 0, 0], F: [0, 0, 0] }])}>
            Añadir fuerza
          </button>
        }
      >
        {forces.length === 0 && <p className="note">No hay fuerzas. Añade una o importa las del escenario 2D.</p>}
        {forces.map((f) => {
          const res = moment3D(origin, f.point, f.F, axisV);
          const [rx, ry, rz] = res.r;
          const [Fx, Fy, Fz] = f.F;
          return (
            <div key={f.id} className="c3-force">
              <div className="c3-force-head">
                <TextField value={f.name} onCommit={(v) => patch(f.id, (x) => ({ ...x, name: v }))} />
                <button type="button" className="btn sm danger" onClick={() => setForces((xs) => xs.filter((x) => x.id !== f.id))}>
                  Quitar
                </button>
              </div>
              <div className="grid3">
                {AXES.map((a, i) => (
                  <NumField key={a} label={`Punto ${a}`} kind="length" value={f.point[i]} onCommit={(v) => patch(f.id, (x) => ({ ...x, point: setAt(x.point, i, v) }))} />
                ))}
                {AXES.map((a, i) => (
                  <NumField key={`F${a}`} label={`F${a}`} kind="force" value={f.F[i]} onCommit={(v) => patch(f.id, (x) => ({ ...x, F: setAt(x.F, i, v) }))} />
                ))}
              </div>
              <div className="c3-res">
                <Kv
                  rows={[
                    ['r = P − O', vecS(res.r, (x) => fmt.length(x))],
                    ['|r|', fmt.length(res.rLen)],
                    ['F', vecS(f.F, (x) => fmt.force(x))],
                    ['|F|', fmt.force(res.F)],
                    ['M = r × F', vecS(res.M, (x) => fmt.torque(x))],
                    ['|M|', fmt.torque(res.Mmag)],
                    ['Dirección de M', res.Mdir ? vecS(res.Mdir, (x) => fmt.num(x, 3)) : 'indefinida (M = 0)'],
                    ['θ entre r y F', fmt.angle(res.theta)],
                    ['d⊥ = |M| / |F|', fmt.length(res.dPerp)],
                    ...(res.Maxis !== null && res.dAxis !== null
                      ? ([
                          ['M respecto al eje = (r × F) · û', fmt.torque(res.Maxis)],
                          ['Brazo respecto al eje = |M eje| / |F⊥|', fmt.length(res.dAxis)],
                        ] as [string, string][])
                      : []),
                  ]}
                />
                <div className="formula">
                  <div>
                    <span className="lhs">M = r × F</span> = (ry·Fz − rz·Fy, rz·Fx − rx·Fz, rx·Fy − ry·Fx)
                  </div>
                  <div>
                    = ({p3(ry)}·{p3(Fz)} − {p3(rz)}·{p3(Fy)}, {p3(rz)}·{p3(Fx)} − {p3(rx)}·{p3(Fz)}, {p3(rx)}·{p3(Fy)} − {p3(ry)}·{p3(Fx)})
                  </div>
                  <div>
                    = {vecS(res.M, n3)} N·m <span className="lhs">(r en m, F en N)</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </Section>

      <Section title="Total">
        <Kv
          rows={[
            ['ΣM', vecS(total.M, (x) => fmt.torque(x))],
            ['|ΣM|', fmt.torque(total.Mmag)],
            ...(total.Maxis !== null ? ([['ΣM · û', fmt.torque(total.Maxis)]] as [string, string][]) : []),
          ]}
        />
        <p className="note">Convenio: M = r × F, con r desde O hasta el punto de aplicación; positivo según la regla de la mano derecha. El brazo de momento es la distancia perpendicular de O a la línea de acción, no |r|.</p>
      </Section>
    </Dialog>
  );
}
