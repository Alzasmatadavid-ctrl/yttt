import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Scenario } from '../../core/model';
import { CAMERA_INFO, PLANE_INFO } from '../../core/model';
import type { ExerciseTemplate, TemplateParam } from '../../core/templates';
import { PLANE_ORDER, buildTemplate, defaultParams, templatesByPlane } from '../../core/templates';
import { useStore } from '../../state/store';
import { attachMediaFile } from '../../state/media';
import { Check, Dialog, NumField, Section, SelectField, Segmented } from '../ui';
import { Icon } from '../icons';
import { ScenarioCapture } from '../canvas/ScenarioCapture';
import { CameraDiagram } from './CameraDiagram';
import '../../styles/library.css';

const builtCache = new Map<string, Scenario>();
function built(id: string): Scenario {
  let sc = builtCache.get(id);
  if (!sc) {
    sc = buildTemplate(id);
    builtCache.set(id, sc);
  }
  return sc;
}

type When = 'start' | 'max' | 'end';
const DEG = Math.PI / 180;

function close() {
  useStore.getState().openDialog(null);
}

function ParamField({ p, value, onChange }: { p: TemplateParam; value: number; onChange: (v: number) => void }) {
  let field;
  switch (p.kind) {
    case 'length':
    case 'mass':
    case 'force':
      field = <NumField label={p.label} kind={p.kind} value={value} min={p.min} max={p.max} onCommit={onChange} />;
      break;
    case 'angle':
      field = (
        <NumField
          label={p.label}
          kind="angle"
          value={value * DEG}
          min={p.min !== undefined ? p.min * DEG : undefined}
          max={p.max !== undefined ? p.max * DEG : undefined}
          onCommit={(rad) => onChange(rad / DEG)}
        />
      );
      break;
    case 'ratio':
      field = <NumField label={p.label} kind="plain" value={value} min={p.min} max={p.max} step={p.step} onCommit={onChange} />;
      break;
    case 'bool':
      field = <Check label={p.label} checked={value !== 0} onChange={(v) => onChange(v ? 1 : 0)} />;
      break;
    case 'select':
      field = <SelectField label={p.label} value={value} options={p.options ?? []} onChange={onChange} />;
      break;
  }
  return (
    <div className="lib-param">
      {field}
      {p.help && <p className="note lib-help">{p.help}</p>}
    </div>
  );
}

function MuscleGroup({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="lib-muscles-row">
      <span className="lib-muscles-title">{title}</span>
      <ul className="chips">
        {items.map((m) => (
          <li key={m} className="chip">
            {m}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Detail({ t, params, setParam, reset }: { t: ExerciseTemplate; params: Record<string, number>; setParam: (k: string, v: number) => void; reset: () => void }) {
  const [when, setWhen] = useState<When>('max');
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(440);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const apply = () => setW(Math.max(220, Math.floor(el.clientWidth)));
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [t.id]);
  const sc = useMemo(() => built(t.id), [t.id]);
  const cam = CAMERA_INFO[t.camera];

  const makeScenario = () => t.build({ ...defaultParams(t), ...params });

  const openNew = () => {
    const s = makeScenario();
    const st = useStore.getState();
    st.addScenario(s);
    close();
    st.requestFit();
    st.setTab('analysis');
    return s;
  };
  const replace = () => {
    const s = makeScenario();
    useStore.getState().askConfirm({
      title: 'Sustituir el escenario actual',
      body: 'Se perderán los cambios del escenario actual que no hayas guardado. Puedes deshacerlo con Ctrl+Z.',
      confirmLabel: 'Sustituir',
      danger: true,
      onConfirm: () => {
        const st = useStore.getState();
        st.replaceActiveScenario(s);
        close();
        st.requestFit();
      },
    });
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    openNew();
    try {
      await attachMediaFile(file);
    } catch (err) {
      useStore.getState().toast(err instanceof Error ? err.message : 'No se pudo abrir el archivo.', 'error');
    }
  };

  return (
    <div className="lib-detail">
      <h3 className="lib-title">{t.name}</h3>
      <div ref={wrap} className="lib-capture-wrap">
        <ScenarioCapture sc={sc} width={w} height={Math.round(w * 0.64)} at={when} planes showCamera />
      </div>
      <Segmented
        label="Momento de la captura"
        value={when}
        onChange={setWhen}
        options={[
          { value: 'start', label: 'Inicio' },
          { value: 'max', label: 'Momento máximo' },
          { value: 'end', label: 'Final' },
        ]}
      />
      <p className="note">Modelo visto desde la cámara: {cam.label}. Los planos de referencia se dibujan sobre la captura.</p>

      <Section title="Dónde colocar la cámara">
        <div className="lib-camera">
          <CameraDiagram camera={t.camera} plane={t.plane} size={200} />
          <div className="lib-camera-text">
            <p className="note">{cam.where}</p>
            <ul className="lib-tips">
              {t.cameraTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section title="Músculos">
        <p className="note">
          <strong>Acción articular analizada</strong> {t.action}
        </p>
        <MuscleGroup title="Principales" items={t.muscles.primary} />
        <MuscleGroup title="Sinergistas" items={t.muscles.synergists} />
        <MuscleGroup title="Estabilizadores" items={t.muscles.stabilizers} />
      </Section>

      <p className="note lib-summary">{t.summary}</p>

      <Section
        title="Parámetros del modelo"
        aside={
          <button type="button" className="btn sm ghost" onClick={reset}>
            Valores por defecto
          </button>
        }
      >
        <div className="grid2">
          {t.params.map((p) => (
            <ParamField key={p.key} p={p} value={params[p.key] ?? p.default} onChange={(v) => setParam(p.key, v)} />
          ))}
        </div>
        <p className="note">Los valores por defecto son ejemplos editables, no datos antropométricos de referencia.</p>
      </Section>

      <div className="lib-actions">
        <button type="button" className="btn primary" onClick={openNew}>
          Abrir como escenario nuevo
        </button>
        <button type="button" className="btn" onClick={replace}>
          Sustituir el escenario actual
        </button>
        <label className="btn lib-file">
          Abrir con mi foto o vídeo
          <input type="file" accept="image/*,video/*" onChange={onFile} />
        </label>
      </div>
    </div>
  );
}

export function LibraryDialog() {
  const plane = useStore((s) => s.libraryPlane);
  const setPlane = useStore((s) => s.setLibraryPlane);
  const list = useMemo(() => templatesByPlane(plane), [plane]);
  const [sel, setSel] = useState<Record<string, string>>({});
  const [paramsById, setParamsById] = useState<Record<string, Record<string, number>>>({});

  const selected = list.find((t) => t.id === sel[plane]) ?? list[0];
  const info = PLANE_INFO[plane];
  const params = selected ? (paramsById[selected.id] ?? defaultParams(selected)) : {};

  return (
    <Dialog size="wide" title="Biblioteca de ejercicios" onClose={close}>
      <div className="lib">
        <div className="lib-tabs" role="tablist" aria-label="Plano anatómico">
          {PLANE_ORDER.map((p) => (
            <button key={p} type="button" role="tab" id={`lib-tab-${p}`} aria-selected={p === plane} aria-controls="lib-panel" className="lib-tab" onClick={() => setPlane(p)}>
              {PLANE_INFO[p].label} <span className="lib-count">{templatesByPlane(p).length}</span>
            </button>
          ))}
        </div>
        <p className="note lib-plane-note">
          {info.axis}. {info.divides} {info.actions} Se registra desde: {info.views.map((v) => CAMERA_INFO[v].label.toLowerCase()).join(' o ')}.
        </p>
        <div className="lib-body" role="tabpanel" id="lib-panel" aria-labelledby={`lib-tab-${plane}`}>
          <div className="lib-grid">
            {list.map((t) => {
              const chips = t.muscles.primary.slice(0, 3);
              const more = t.muscles.primary.length - chips.length;
              return (
                <button key={t.id} type="button" className="lib-card" aria-pressed={selected?.id === t.id} onClick={() => setSel((s) => ({ ...s, [plane]: t.id }))}>
                  <div className="lib-card-cap">
                    <ScenarioCapture sc={built(t.id)} width={260} height={150} at="max" planes showCamera />
                  </div>
                  <strong className="lib-card-name">{t.name}</strong>
                  <span className="lib-card-sub">
                    {t.group} · {t.action}
                  </span>
                  <span className="chips">
                    {chips.map((m) => (
                      <span key={m} className="chip">
                        {m}
                      </span>
                    ))}
                    {more > 0 && <span className="chip">+{more}</span>}
                  </span>
                  <span className="lib-card-cam">
                    <Icon name="camera" width={14} height={14} />
                    {CAMERA_INFO[t.camera].label}
                  </span>
                </button>
              );
            })}
          </div>
          {selected && (
            <Detail
              key={selected.id}
              t={selected}
              params={params}
              setParam={(k, v) => setParamsById((m) => ({ ...m, [selected.id]: { ...(m[selected.id] ?? defaultParams(selected)), [k]: v } }))}
              reset={() => setParamsById((m) => ({ ...m, [selected.id]: defaultParams(selected) }))}
            />
          )}
        </div>
      </div>
    </Dialog>
  );
}

