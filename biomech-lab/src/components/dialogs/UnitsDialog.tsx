import { Dialog, SelectField, Check, Section } from '../ui';
import { useStore } from '../../state/store';
import type { AngleUnit, ForceUnit, LengthUnit, MassUnit, TorqueUnit, UnitSystem } from '../../core/units';
import { G0, UNIT_PRESETS, makeFormatter } from '../../core/units';

const opts = <T extends string>(xs: [T, string][]) => xs.map(([value, label]) => ({ value, label }));
const LENGTHS = opts<LengthUnit>([['m', 'm'], ['cm', 'cm'], ['mm', 'mm'], ['in', 'in']]);
const FORCES = opts<ForceUnit>([['N', 'N'], ['kgf', 'kgf'], ['lbf', 'lbf']]);
const TORQUES = opts<TorqueUnit>([['N·m', 'N·m'], ['N·cm', 'N·cm'], ['kgf·m', 'kgf·m'], ['kgf·cm', 'kgf·cm'], ['lbf·ft', 'lbf·ft'], ['lbf·in', 'lbf·in']]);
const MASSES = opts<MassUnit>([['kg', 'kg'], ['lb', 'lb']]);
const ANGLES = opts<AngleUnit>([['deg', 'Grados'], ['rad', 'Radianes']]);

export function UnitsDialog() {
  const units = useStore((s) => s.project.units);
  const setUnits = useStore((s) => s.setUnits);
  const close = () => useStore.getState().openDialog(null);
  const fmt = makeFormatter(units);
  const set = (patch: Partial<UnitSystem>) => setUnits({ ...units, ...patch });
  const matches = (p: (typeof UNIT_PRESETS)[number]) =>
    (['length', 'force', 'torque', 'mass', 'angle'] as const).every((k) => p.units[k] === units[k]);
  return (
    <Dialog
      title="Unidades"
      onClose={close}
      footer={
        <button type="button" className="btn primary" onClick={close}>
          Cerrar
        </button>
      }
    >
      <Section title="Combinaciones habituales">
        <div className="dlg-presets">
          {UNIT_PRESETS.map((p) => (
            <button key={p.id} type="button" className="dlg-preset" aria-pressed={matches(p)} onClick={() => setUnits({ ...p.units, decimalComma: units.decimalComma })}>
              <b>{p.label}</b>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Por magnitud">
        <div className="grid2">
          <SelectField label="Longitud" value={units.length} options={LENGTHS} onChange={(v) => set({ length: v })} />
          <SelectField label="Fuerza" value={units.force} options={FORCES} onChange={(v) => set({ force: v })} />
          <SelectField label="Momento" value={units.torque} options={TORQUES} onChange={(v) => set({ torque: v })} />
          <SelectField label="Masa" value={units.mass} options={MASSES} onChange={(v) => set({ mass: v })} />
          <SelectField label="Ángulo" value={units.angle} options={ANGLES} onChange={(v) => set({ angle: v })} />
        </div>
        <Check label="Coma decimal" checked={units.decimalComma} onChange={(v) => set({ decimalComma: v })} />
      </Section>
      <Section title="Vista previa">
        <div className="dlg-preview" aria-live="polite">
          {fmt.length(0.3)} · {fmt.force(10 * G0)} · {fmt.torque(0.3 * 10 * G0)} · {fmt.mass(10)} · {fmt.angle(Math.PI / 2)}
        </div>
        <p className="note">Los cálculos se hacen siempre en SI; sólo cambia cómo se muestran e introducen los valores.</p>
      </Section>
    </Dialog>
  );
}
