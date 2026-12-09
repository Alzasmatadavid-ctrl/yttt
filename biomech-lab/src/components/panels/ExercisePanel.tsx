/** Pestaña «Ejercicio»: escenario, plano y cámara, parámetros de la biblioteca, movimiento y silueta. */
import { useState } from 'react';
import '../../styles/panels.css';
import type { AnatomicalPlane, CameraView, Constraint } from '../../core/model';
import { CAMERA_INFO, PLANE_INFO, uid } from '../../core/model';
import { defaultParams, templateById } from '../../core/templates';
import type { TemplateParam } from '../../core/templates';
import { useStore } from '../../state/store';
import { useModel } from '../../state/model';
import { nextName, nodeName, segName } from '../../state/ops';
import { Check, NumField, Section, SelectField, TextField } from '../ui';
import { MediaSection } from './MediaSection';

// ───────── escenario ─────────

function ScenarioSection() {
  const { sc } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  const renameScenario = useStore((s) => s.renameScenario);
  return (
    <Section title="Escenario">
      <div className="pn-block">
        <TextField label="Nombre" value={sc.name} onCommit={(v) => renameScenario(sc.id, v)} />
        <TextField
          label="Notas"
          multiline
          value={sc.notes}
          onCommit={(v) =>
            updateScenario((d) => {
              d.notes = v;
            })
          }
        />
      </div>
    </Section>
  );
}

// ───────── plano y cámara ─────────

function PlaneSection() {
  const { sc } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  const layers = useStore((s) => s.layers);
  const setLayer = useStore((s) => s.setLayer);
  const plane = PLANE_INFO[sc.motionPlane];
  const cam = CAMERA_INFO[sc.camera];
  return (
    <Section title="Plano y cámara">
      <div className="pn-block">
        <SelectField
          label="Plano del movimiento"
          value={sc.motionPlane}
          options={(Object.keys(PLANE_INFO) as AnatomicalPlane[]).map((k) => ({ value: k, label: PLANE_INFO[k].label }))}
          onChange={(v) =>
            updateScenario((d) => {
              d.motionPlane = v;
              if (!PLANE_INFO[v].views.includes(d.camera)) d.camera = PLANE_INFO[v].views[0];
            })
          }
        />
        <SelectField
          label="Cámara"
          value={sc.camera}
          options={(Object.keys(CAMERA_INFO) as CameraView[]).map((k) => ({ value: k, label: CAMERA_INFO[k].label }))}
          onChange={(v) =>
            updateScenario((d) => {
              d.camera = v;
            })
          }
        />
        <TextField
          label="Descripción de la vista"
          value={sc.plane}
          onCommit={(v) =>
            updateScenario((d) => {
              d.plane = v;
            })
          }
        />
        <p className="note">
          {plane.axis}. {plane.divides} {plane.actions}
        </p>
        <p className="note">{cam.where}</p>
        <Check label="Mostrar trazas de los planos" checked={layers.planes} onChange={(v) => setLayer('planes', v)} />
      </div>
    </Section>
  );
}

// ───────── plantilla ─────────

function ParamField({ p, value, onChange }: { p: TemplateParam; value: number; onChange: (v: number) => void }) {
  switch (p.kind) {
    case 'bool':
      return <Check label={p.label} checked={value !== 0} onChange={(v) => onChange(v ? 1 : 0)} />;
    case 'select':
      return <SelectField label={p.label} value={value} options={p.options ?? []} onChange={onChange} />;
    case 'angle': {
      const toRad = (d: number) => (d * Math.PI) / 180;
      return (
        <NumField
          label={p.label}
          kind="angle"
          value={toRad(value)}
          min={p.min !== undefined ? toRad(p.min) : undefined}
          max={p.max !== undefined ? toRad(p.max) : undefined}
          onCommit={(v) => onChange((v * 180) / Math.PI)}
        />
      );
    }
    case 'length':
    case 'mass':
    case 'force':
      return <NumField label={p.label} kind={p.kind} value={value} min={p.min} max={p.max} onCommit={onChange} />;
    default:
      return <NumField label={p.label} kind="plain" value={value} min={p.min} max={p.max} step={p.step} onCommit={onChange} />;
  }
}

function MuscleChips({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="pn-block">
      <span className="note">{title}</span>
      <div className="chips">
        {items.map((m) => (
          <span key={m} className="chip">
            {m}
          </span>
        ))}
      </div>
    </div>
  );
}

function TemplateSection({ templateId }: { templateId: string }) {
  const { sc } = useModel();
  const askConfirm = useStore((s) => s.askConfirm);
  const replaceActiveScenario = useStore((s) => s.replaceActiveScenario);
  const t = templateById(templateId);
  const [params, setParams] = useState<Record<string, number>>(() => (t ? { ...defaultParams(t), ...(sc.templateParams ?? {}) } : {}));
  if (!t) return null;
  const apply = () =>
    askConfirm({
      title: 'Reconstruir el modelo',
      body: 'Se reconstruirá el modelo con estos parámetros y se perderán las ediciones manuales de este escenario. Puedes deshacerlo con Ctrl+Z.',
      confirmLabel: 'Reconstruir',
      onConfirm: () => {
        const next = t.build(params);
        next.name = sc.name;
        next.media = sc.media;
        next.templateId = t.id;
        next.templateParams = { ...params };
        replaceActiveScenario(next);
      },
    });
  return (
    <Section title="Ejercicio de la biblioteca">
      <div className="pn-block">
        <strong>{t.name}</strong>
        <p className="note">{t.action}</p>
        <MuscleChips title="Principales" items={t.muscles.primary} />
        <MuscleChips title="Sinergistas" items={t.muscles.synergists} />
        <MuscleChips title="Estabilizadores" items={t.muscles.stabilizers} />
        {t.cameraTips.length > 0 && (
          <div className="pn-block">
            <span className="note">Consejos para grabar el ejercicio</span>
            <ul className="pn-ul">
              {t.cameraTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        )}
        {t.params.length > 0 && (
          <div className="pn-block">
            <span className="note">Parámetros</span>
            {t.params.map((p) => (
              <ParamField key={p.key} p={p} value={params[p.key] ?? p.default} onChange={(v) => setParams((prev) => ({ ...prev, [p.key]: v }))} />
            ))}
            <div className="row wrap">
              <button type="button" className="btn sm" onClick={apply}>
                Aplicar parámetros
              </button>
              <button type="button" className="btn ghost sm" onClick={() => setParams(defaultParams(t))}>
                Valores por defecto
              </button>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

// ───────── movimiento ─────────

function MotionSection() {
  const { sc, tree, km, rom, pose } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  const select = useStore((s) => s.select);
  const selection = useStore((s) => s.selection);
  const joints = sc.nodes.filter((n) => n.kind === 'joint');

  const addConstraint = () => {
    const nodeId = selection?.kind === 'node' && sc.nodes.some((n) => n.id === selection.id) ? selection.id : sc.nodes[sc.nodes.length - 1]?.id;
    if (!nodeId) return;
    const p = pose.pos.get(nodeId) ?? [0, 0];
    const seg = tree.parentSeg.get(nodeId);
    const c: Constraint = {
      id: uid('rst'),
      name: nextName('Restricción', sc.motion.constraints.map((x) => x.name)),
      nodeId,
      target: { kind: 'x', x: p[0] },
      adjust: seg ? [seg] : [],
      enabled: true,
    };
    updateScenario((d) => {
      d.motion.constraints.push(c);
    });
    select({ kind: 'constraint', id: c.id });
  };

  return (
    <Section title="Movimiento">
      <div className="pn-block">
        <div className="grid2">
          <TextField
            label="Etiqueta del inicio"
            value={sc.motion.startLabel}
            onCommit={(v) =>
              updateScenario((d) => {
                d.motion.startLabel = v;
              })
            }
          />
          <TextField
            label="Etiqueta del final"
            value={sc.motion.endLabel}
            onCommit={(v) =>
              updateScenario((d) => {
                d.motion.endLabel = v;
              })
            }
          />
        </div>
        <SelectField
          label="Articulación mostrada en el deslizador"
          value={sc.motion.displayJointId ?? ''}
          options={[{ value: '', label: 'Ninguna (mostrar %)' }, ...joints.map((j) => ({ value: j.id, label: j.name }))]}
          onChange={(v) =>
            updateScenario((d) => {
              d.motion.displayJointId = v || null;
            })
          }
        />
        <div className="pn-list">
          {sc.motion.drivers.map((d) => (
            <button key={d.id} type="button" className="pn-item" onClick={() => select({ kind: 'driver', id: d.id })}>
              <span className="pn-item-main">Movimiento de {segName(sc, d.segmentId)}</span>
            </button>
          ))}
          {sc.motion.constraints.map((c) => (
            <button key={c.id} type="button" className="pn-item" onClick={() => select({ kind: 'constraint', id: c.id })}>
              <span className="pn-item-main">
                Restricción: {c.name} ({nodeName(sc, c.nodeId)})
              </span>
              {!c.enabled && <span className="chip">desactivada</span>}
            </button>
          ))}
          {!sc.motion.drivers.length && !sc.motion.constraints.length && (
            <p className="note">Sin movimiento definido. Selecciona un segmento y pulsa «Mover este segmento en el recorrido».</p>
          )}
        </div>
        <div>
          <button type="button" className="btn sm" disabled={!sc.nodes.length} onClick={addConstraint}>
            Añadir restricción
          </button>
        </div>
        {km.issues.map((m, i) => (
          <div key={i} className="msg warn">
            {m}
          </div>
        ))}
        {rom && !rom.allConverged && (
          <div className="msg warn">Las restricciones no se cumplen en todo el recorrido: revisa los segmentos que ajusta el solver.</div>
        )}
      </div>
    </Section>
  );
}

// ───────── silueta ─────────

function SilhouetteSection() {
  const { sc } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  const layers = useStore((s) => s.layers);
  const setLayer = useStore((s) => s.setLayer);
  return (
    <Section title="Silueta">
      <div className="pn-block">
        <Check label="Mostrar silueta" checked={layers.silhouette} onChange={(v) => setLayer('silhouette', v)} />
        {sc.silhouette ? (
          <div>
            <button
              type="button"
              className="btn sm"
              onClick={() =>
                updateScenario((d) => {
                  d.silhouette = null;
                })
              }
            >
              Quitar silueta
            </button>
          </div>
        ) : (
          <div>
            <button
              type="button"
              className="btn sm"
              onClick={() =>
                updateScenario((d) => {
                  d.silhouette = { widths: Object.fromEntries(d.segments.map((s) => [s.id, 0.08])) };
                })
              }
            >
              Crear silueta
            </button>
          </div>
        )}
        <p className="note">La silueta es orientativa: sólo se dibuja y no interviene en los cálculos.</p>
      </div>
    </Section>
  );
}

// ───────── peso segmentario ─────────

function AnthroSection() {
  const openDialog = useStore((s) => s.openDialog);
  return (
    <Section title="Peso de los segmentos">
      <div className="pn-block">
        <p className="note">Opcional y explícito: usa la tabla de Dempster recogida por Winter (2009) con la masa corporal que indiques.</p>
        <div>
          <button type="button" className="btn sm" onClick={() => openDialog('anthro')}>
            Añadir peso segmentario
          </button>
        </div>
      </div>
    </Section>
  );
}

// ───────── raíz ─────────

export function ExercisePanel() {
  const { sc } = useModel();
  return (
    <div className="pn">
      <ScenarioSection />
      <PlaneSection />
      {sc.templateId && templateById(sc.templateId) && <TemplateSection key={`${sc.id}:${sc.templateId}`} templateId={sc.templateId} />}
      <MotionSection />
      <SilhouetteSection />
      <Section title="Foto o vídeo de referencia">
        <MediaSection />
      </Section>
      <AnthroSection />
    </div>
  );
}
