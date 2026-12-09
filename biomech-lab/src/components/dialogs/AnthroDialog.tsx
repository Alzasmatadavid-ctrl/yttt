import { useMemo, useState } from 'react';
import { Dialog, NumField, SelectField, Kv, Section } from '../ui';
import { useStore } from '../../state/store';
import { useModel } from '../../state/model';
import { addForce } from '../../state/ops';
import { ANTHRO_SOURCE, DEMPSTER_WINTER } from '../../core/anthropometry';
import { G0, fmtNum } from '../../core/units';

export function AnthroDialog() {
  const { sc, tree, fmt } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  const toast = useStore((s) => s.toast);
  const close = () => useStore.getState().openDialog(null);

  const [mass, setMass] = useState(0);
  const [typeId, setTypeId] = useState(DEMPSTER_WINTER[0].id);
  const [segSel, setSegSel] = useState<string | null>(null);
  const [proxSel, setProxSel] = useState<string | null>(null);

  const seg = sc.segments.find((s) => s.id === segSel) ?? sc.segments[0] ?? null;
  const type = DEMPSTER_WINTER.find((x) => x.id === typeId) ?? DEMPSTER_WINTER[0];
  const nodeName = (id: string) => sc.nodes.find((n) => n.id === id)?.name ?? id;

  const proximalEnd: 'a' | 'b' = useMemo(() => {
    if (!seg) return 'a';
    const def = tree.segParent.get(seg.id);
    const chosen = proxSel ?? def;
    return chosen === seg.b && chosen !== seg.a ? 'b' : 'a';
  }, [seg, tree, proxSel]);

  const m = type.massFraction * mass;
  const W = m * G0;
  const t = seg ? (proximalEnd === 'a' ? type.comFromProximal : 1 - type.comFromProximal) : 0;
  const canAdd = mass > 0 && !!seg;
  const pct = (v: number) => fmtNum(v * 100, 1, fmt.units.decimalComma) + ' %';

  const add = () => {
    if (!seg || !canAdd) return;
    updateScenario((d) => {
      addForce(d, {
        name: `Peso ${type.name}`,
        type: 'segmentWeight',
        internal: false,
        attach: { kind: 'segment', segmentId: seg.id, t },
        dir: { kind: 'absolute', angle: -Math.PI / 2 },
        mag: { kind: 'mass', mass: m, factor: 1 },
        showLine: true,
      });
    });
    toast('Peso segmentario añadido');
    close();
  };

  return (
    <Dialog
      title="Peso de los segmentos (Dempster)"
      size="mid"
      onClose={close}
      footer={
        <>
          <button type="button" className="btn" onClick={close}>
            Cancelar
          </button>
          <button type="button" className="btn primary" disabled={!canAdd} onClick={add}>
            Añadir
          </button>
        </>
      }
    >
      <p className="note">
        Es opcional: sólo se añade un peso segmentario si lo eliges aquí e introduces tu masa corporal.
      </p>
      <Section title="Datos">
        <div className="grid2">
          <NumField label="Masa corporal" kind="mass" value={mass} min={0} onCommit={setMass} />
          <SelectField
            label="Tipo de segmento (tabla)"
            value={typeId}
            options={DEMPSTER_WINTER.map((x) => ({ value: x.id, label: x.name }))}
            onChange={setTypeId}
          />
          <SelectField
            label="Segmento del modelo"
            value={seg?.id ?? ''}
            disabled={!seg}
            options={sc.segments.length ? sc.segments.map((s) => ({ value: s.id, label: s.name })) : [{ value: '', label: 'Sin segmentos' }]}
            onChange={(v) => {
              setSegSel(v);
              setProxSel(null);
            }}
          />
          <SelectField
            label="Extremo proximal"
            value={seg ? (proximalEnd === 'a' ? seg.a : seg.b) : ''}
            disabled={!seg}
            options={seg ? [{ value: seg.a, label: nodeName(seg.a) }, { value: seg.b, label: nodeName(seg.b) }] : [{ value: '', label: '—' }]}
            onChange={setProxSel}
          />
        </div>
        {mass <= 0 && <div className="msg info">Introduce la masa corporal para calcular el peso del segmento.</div>}
      </Section>
      <Section title="Valores de la tabla">
        <Kv
          rows={[
            ['Masa del segmento / masa corporal', pct(type.massFraction)],
            ['Centro de masas desde el extremo proximal', pct(type.comFromProximal)],
            ['Extremo proximal (tabla)', type.proximal],
            ['Extremo distal (tabla)', type.distal],
          ]}
        />
      </Section>
      <Section title="Vista previa">
        <Kv
          rows={[
            ['Masa del segmento = fracción × masa corporal', fmt.mass(m)],
            ['Peso W = m · g₀', fmt.force(W)],
            ['Posición del centro de masas', seg ? `${pct(type.comFromProximal)} desde ${nodeName(proximalEnd === 'a' ? seg.a : seg.b)}` : '—'],
          ]}
        />
      </Section>
      <p className="note">Fuente: {ANTHRO_SOURCE}</p>
      <p className="note">Son valores medios de una muestra de referencia; no sustituyen a medidas individuales.</p>
    </Dialog>
  );
}
