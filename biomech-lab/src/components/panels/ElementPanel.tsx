/** Pestaña «Elemento»: esquema del modelo y editor del elemento seleccionado. */
import type { ReactNode } from 'react';
import '../../styles/panels.css';
import type { Constraint, ConstraintTarget, Driver, Force, Id, JointConvention, MuscleGroup, Scenario } from '../../core/model';
import { DEFAULT_JOINT, FORCE_TYPE_INTERNAL, FORCE_TYPE_LABEL, uid } from '../../core/model';
import type { ForceType } from '../../core/model';
import { jointAngles, jointConv } from '../../core/kinematics';
import { includeKey, isIncluded } from '../../core/analysis';
import { MUSCLES } from '../../core/muscles';
import { G0 } from '../../core/units';
import type { V2 } from '../../core/vector';
import { angleOf, cross, dot, len, sub } from '../../core/vector';
import { useStore, type SelKind, type Selection } from '../../state/store';
import { useModel } from '../../state/model';
import {
  bakePose,
  deleteSelection,
  nodeName,
  poseDiffers,
  segName,
  setJointAngle,
  setNodeKind,
  setSegmentAngle,
  setSegmentLength,
} from '../../state/ops';
import { measureAngle, measureDistance } from '../../state/measures';
import { Check, Kv, NumField, Section, SelectField, Segmented, TextField } from '../ui';
import { MediaSection } from './MediaSection';

// ───────── utilidades ─────────

/** Devuelve una función que edita la geometría base del escenario activo (fijando antes la pose mostrada). */
function useGeoEdit() {
  const { pose } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  return (recipe: (d: Scenario) => void) =>
    updateScenario((d) => {
      if (poseDiffers(d, pose.pos)) bakePose(d, pose.pos);
      recipe(d);
    });
}

function useEdit() {
  return useStore((s) => s.updateScenario);
}

const KIND_LABEL: Record<SelKind, string> = {
  node: 'Punto',
  segment: 'Segmento',
  force: 'Fuerza',
  angle: 'Medida de ángulo',
  distance: 'Medida de distancia',
  ref: 'Referencia',
  constraint: 'Restricción',
  driver: 'Movimiento del segmento',
  media: 'Foto o vídeo de referencia',
  guides: 'Trazas de los planos',
};

const seg2 = (sc: Scenario, id: Id) => sc.segments.find((s) => s.id === id);

function Block({ children }: { children: ReactNode }) {
  return <div className="pn-block">{children}</div>;
}

// ───────── esquema del modelo ─────────

function OutlineRow({ sel, main, value, chips }: { sel: Selection; main: ReactNode; value?: ReactNode; chips?: ReactNode }) {
  const select = useStore((s) => s.select);
  return (
    <button type="button" className="pn-item" onClick={() => select(sel)}>
      <span className="pn-item-main">{main}</span>
      {chips}
      {value !== undefined && <span className="pn-item-val">{value}</span>}
    </button>
  );
}

function Outline() {
  const { sc, tree, pose, resolved, fmt } = useModel();
  const openDialog = useStore((s) => s.openDialog);

  if (!sc.nodes.length) {
    return (
      <div className="pn-empty">
        <p className="note">
          El modelo está vacío. Con las herramientas de la barra izquierda puedes dibujarlo: J para colocar articulaciones, S para unirlas con
          segmentos y F para añadir fuerzas. También puedes partir de un ejercicio de la biblioteca.
        </p>
        <div>
          <button type="button" className="btn" onClick={() => openDialog('library')}>
            Abrir la biblioteca
          </button>
        </div>
      </div>
    );
  }

  const nVal = (r: number | null) => (r === null ? '—' : fmt.angle(r));
  return (
    <div className="pn">
      <Section title={<>Articulaciones y puntos <small>{sc.nodes.length}</small></>}>
        <div className="pn-list">
          {sc.nodes.map((n) => (
            <OutlineRow
              key={n.id}
              sel={{ kind: 'node', id: n.id }}
              main={`${n.name}${n.kind === 'point' ? ' (punto)' : ''}`}
              chips={
                <span className="chips">
                  {sc.rootId === n.id && <span className="chip">raíz</span>}
                  {sc.analysis.jointId === n.id && <span className="chip">analizada</span>}
                </span>
              }
            />
          ))}
        </div>
      </Section>
      <Section title={<>Segmentos <small>{sc.segments.length}</small></>}>
        <div className="pn-list">
          {sc.segments.map((s) => {
            const a = pose.pos.get(s.a);
            const b = pose.pos.get(s.b);
            return (
              <OutlineRow
                key={s.id}
                sel={{ kind: 'segment', id: s.id }}
                main={`${s.name} (${nodeName(sc, s.a)} – ${nodeName(sc, s.b)})`}
                value={a && b ? fmt.length(len(sub(b, a))) : undefined}
              />
            );
          })}
        </div>
      </Section>
      <Section title={<>Fuerzas <small>{sc.forces.length}</small></>}>
        <div className="pn-list">
          {sc.forces.map((f) => {
            const r = resolved.find((x) => x.force.id === f.id);
            return (
              <OutlineRow
                key={f.id}
                sel={{ kind: 'force', id: f.id }}
                main={f.name}
                chips={f.internal ? <span className="chip">interna</span> : undefined}
                value={r && r.known ? fmt.force(Math.abs(r.magnitude)) : '—'}
              />
            );
          })}
        </div>
      </Section>
      <Section title={<>Medidas <small>{sc.angles.length + sc.distances.length}</small></>}>
        <div className="pn-list">
          {sc.angles.map((m) => {
            const v = measureAngle(sc, pose.pos, resolved, m);
            return <OutlineRow key={m.id} sel={{ kind: 'angle', id: m.id }} main={`Ángulo: ${v.desc}`} value={nVal(v.value)} />;
          })}
          {sc.distances.map((m) => {
            const v = measureDistance(sc, pose.pos, resolved, m);
            return (
              <OutlineRow key={m.id} sel={{ kind: 'distance', id: m.id }} main={`Distancia: ${v.desc}`} value={v.value === null ? '—' : fmt.length(v.value)} />
            );
          })}
        </div>
      </Section>
      <Section title={<>Referencias <small>{sc.refs.length}</small></>}>
        <div className="pn-list">
          {sc.refs.map((r) => (
            <OutlineRow key={r.id} sel={{ kind: 'ref', id: r.id }} main={r.name} value={fmt.length(len([r.x2 - r.x1, r.y2 - r.y1]))} />
          ))}
        </div>
      </Section>
      <Section title={<>Movimiento <small>{sc.motion.drivers.length + sc.motion.constraints.length}</small></>}>
        <div className="pn-list">
          {sc.motion.drivers.map((d) => {
            const keys = [...d.keys].sort((a, b) => a.t - b.t);
            const first = keys[0];
            const last = keys[keys.length - 1];
            return (
              <OutlineRow
                key={d.id}
                sel={{ kind: 'driver', id: d.id }}
                main={segName(sc, d.segmentId)}
                value={first && last ? `${fmt.angle(first.angle, false)} → ${fmt.angle(last.angle)}` : '—'}
              />
            );
          })}
          {sc.motion.constraints.map((c) => (
            <OutlineRow
              key={c.id}
              sel={{ kind: 'constraint', id: c.id }}
              main={`Restricción: ${c.name}`}
              chips={!c.enabled ? <span className="chip">desactivada</span> : undefined}
            />
          ))}
        </div>
      </Section>
      {tree.looseSegs.length > 0 && sc.rootId && (
        <p className="note">Hay segmentos fuera del árbol de la raíz: no participan en el recorrido.</p>
      )}
    </div>
  );
}

// ───────── cabecera ─────────

function Header({ sel, title }: { sel: Selection; title: string }) {
  const select = useStore((s) => s.select);
  const update = useEdit();
  const { sc } = useModel();
  const kindLabel = sel.kind === 'node' ? (sc.nodes.find((n) => n.id === sel.id)?.kind === 'joint' ? 'Articulación' : 'Punto') : KIND_LABEL[sel.kind];
  return (
    <div className="pn-head">
      <div className="pn-head-title">
        <small>{kindLabel}</small>
        <strong>{title}</strong>
      </div>
      <div className="row wrap">
        <button type="button" className="btn ghost sm" onClick={() => select(null)}>
          Volver al modelo
        </button>
        <button
          type="button"
          className="btn danger sm"
          onClick={() => {
            update((d) => deleteSelection(d, sel));
            select(null);
          }}
        >
          Eliminar
        </button>
      </div>
    </div>
  );
}

// ───────── nodo ─────────

function MuscleSelect({ label, value, onChange }: { label: string; value: MuscleGroup | undefined; onChange: (g: MuscleGroup | undefined) => void }) {
  const keys = Object.keys(MUSCLES) as (keyof typeof MUSCLES)[];
  const currentKey = value ? keys.find((k) => MUSCLES[k].group === value.group) : undefined;
  const custom = value && !currentKey;
  const options = [
    { value: 'none', label: 'Ninguno' },
    ...(custom ? [{ value: 'custom', label: value.group }] : []),
    ...keys.map((k) => ({ value: k as string, label: MUSCLES[k].group })),
  ];
  return (
    <Block>
      <SelectField
        label={label}
        value={currentKey ?? (custom ? 'custom' : 'none')}
        options={options}
        onChange={(v) => {
          if (v === 'custom') return;
          if (v === 'none') return onChange(undefined);
          const g = MUSCLES[v as keyof typeof MUSCLES];
          onChange({ group: g.group, muscles: [...g.muscles] });
        }}
      />
      {value && (
        <div className="chips">
          {value.muscles.map((m) => (
            <span key={m} className="chip">
              {m}
            </span>
          ))}
        </div>
      )}
    </Block>
  );
}

function NodeEditor({ id }: { id: Id }) {
  const { sc, km, pose } = useModel();
  const edit = useEdit();
  const geo = useGeoEdit();
  const setTab = useStore((s) => s.setTab);
  const node = sc.nodes.find((n) => n.id === id);
  if (!node) return null;
  const p = pose.pos.get(id) ?? ([node.x, node.y] as V2);
  const isJoint = node.kind === 'joint';
  const conv = jointConv(sc, id);
  const info = isJoint ? jointAngles(sc, km, pose.pos, id) : null;
  const driven = km.drivers.some((x) => x.jointId === id && x.driver.mode === 'joint');
  const setConv = (patch: Partial<JointConvention>) =>
    edit((d) => {
      const n = d.nodes.find((x) => x.id === id);
      if (!n) return;
      n.joint = { ...DEFAULT_JOINT, ...(n.joint ?? {}), ...patch };
    });

  return (
    <div className="pn">
      <Header sel={{ kind: 'node', id }} title={node.name} />
      <Section title="Datos">
        <Block>
          <TextField
            label="Nombre"
            value={node.name}
            onCommit={(v) =>
              edit((d) => {
                const n = d.nodes.find((x) => x.id === id);
                if (n && v.trim()) n.name = v.trim();
              })
            }
          />
          <Segmented
            label="Tipo de nodo"
            value={node.kind}
            options={[
              { value: 'joint', label: 'Articulación' },
              { value: 'point', label: 'Punto' },
            ]}
            onChange={(k) => edit((d) => setNodeKind(d, id, k))}
          />
          <div className="grid2">
            <NumField
              label="Posición x"
              kind="length"
              value={p[0]}
              onCommit={(v) =>
                geo((d) => {
                  const n = d.nodes.find((x) => x.id === id);
                  if (n) n.x = v;
                })
              }
            />
            <NumField
              label="Posición y"
              kind="length"
              value={p[1]}
              onCommit={(v) =>
                geo((d) => {
                  const n = d.nodes.find((x) => x.id === id);
                  if (n) n.y = v;
                })
              }
            />
          </div>
          {sc.rootId === id ? (
            <span className="chip">Raíz del modelo (fija)</span>
          ) : (
            <div>
              <button
                type="button"
                className="btn sm"
                onClick={() =>
                  edit((d) => {
                    d.rootId = id;
                  })
                }
              >
                Usar como raíz
              </button>
            </div>
          )}
        </Block>
      </Section>
      {isJoint && (
        <>
          <Section title="Ángulo articular">
            <Block>
              {info && info.anatomical !== null ? (
                <NumField
                  label="Ángulo anatómico"
                  kind="angle"
                  value={info.anatomical}
                  disabled={driven}
                  onCommit={(v) => geo((d) => void setJointAngle(d, id, v))}
                />
              ) : (
                <p className="note">Esta articulación no tiene un segmento distal conectado en el árbol, así que no hay ángulo que medir.</p>
              )}
              {driven && <p className="note">Lo controla el recorrido: edita el driver del segmento distal.</p>}
              {info && info.interior !== null && <Kv rows={[['Ángulo interior', <InteriorAngle key="i" rad={info.interior} />]]} />}
              <div>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    edit((d) => {
                      d.analysis.jointId = id;
                    });
                    setTab('analysis');
                  }}
                >
                  Analizar esta articulación
                </button>
              </div>
            </Block>
          </Section>
          <Section title="Convención anatómica">
            <Block>
              <div className="grid2">
                <TextField label="Acción positiva" value={conv.positiveLabel} onCommit={(v) => setConv({ positiveLabel: v })} />
                <TextField label="Acción negativa" value={conv.negativeLabel} onCommit={(v) => setConv({ negativeLabel: v })} />
              </div>
              <Segmented
                label="Sentido de la acción positiva"
                value={conv.positiveSense === 1 ? 'ccw' : 'cw'}
                options={[
                  { value: 'ccw', label: 'Antihorario' },
                  { value: 'cw', label: 'Horario' },
                ]}
                onChange={(v) => setConv({ positiveSense: v === 'ccw' ? 1 : -1 })}
              />
              <p className="note">Sentido de giro del segmento distal respecto al proximal que corresponde a la acción positiva (vista actual).</p>
              <div className="grid2">
                <NumField label="Cero anatómico" kind="angle" value={conv.zeroOffset} onCommit={(v) => setConv({ zeroOffset: v })} />
                <NumField label="Centro del intervalo" kind="angle" value={conv.wrapCenter} onCommit={(v) => setConv({ wrapCenter: v })} />
              </div>
              <p className="note">
                El cero anatómico es el ángulo relativo entre segmentos (distal menos proximal) que equivale a 0° anatómico. El centro del
                intervalo decide en qué rango de 360° se muestra el ángulo.
              </p>
            </Block>
          </Section>
          <Section title="Grupos musculares">
            <Block>
              <MuscleSelect
                label={`Producen «${conv.positiveLabel}»`}
                value={node.joint?.muscles?.positive}
                onChange={(g) =>
                  edit((d) => {
                    const n = d.nodes.find((x) => x.id === id);
                    if (!n) return;
                    n.joint = { ...DEFAULT_JOINT, ...(n.joint ?? {}) };
                    n.joint.muscles = { ...(n.joint.muscles ?? {}), positive: g };
                  })
                }
              />
              <MuscleSelect
                label={`Producen «${conv.negativeLabel}»`}
                value={node.joint?.muscles?.negative}
                onChange={(g) =>
                  edit((d) => {
                    const n = d.nodes.find((x) => x.id === id);
                    if (!n) return;
                    n.joint = { ...DEFAULT_JOINT, ...(n.joint ?? {}) };
                    n.joint.muscles = { ...(n.joint.muscles ?? {}), negative: g };
                  })
                }
              />
            </Block>
          </Section>
        </>
      )}
    </div>
  );
}

function InteriorAngle({ rad }: { rad: number }) {
  const { fmt } = useModel();
  return <>{fmt.angle(rad)}</>;
}

// ───────── driver ─────────

function DriverEditor({ driverId }: { driverId: Id }) {
  const { sc } = useModel();
  const edit = useEdit();
  const drv = sc.motion.drivers.find((d) => d.id === driverId);
  if (!drv) return null;
  const mut = (fn: (d: Driver) => void) =>
    edit((s) => {
      const d = s.motion.drivers.find((x) => x.id === driverId);
      if (d) fn(d);
    });
  const sorted = (d: Driver) => d.keys.sort((a, b) => a.t - b.t);
  // Se muestra ordenado, pero se edita por posición en el array ya ordenado.
  const keys = [...drv.keys].sort((a, b) => a.t - b.t);
  const setKey = (i: number, patch: { t?: number; angle?: number }) =>
    mut((d) => {
      sorted(d);
      Object.assign(d.keys[i], patch);
      sorted(d);
    });
  return (
    <Block>
      <Segmented
        label="Modo del movimiento"
        value={drv.mode}
        options={[
          { value: 'joint', label: 'Ángulo articular' },
          { value: 'absolute', label: 'Ángulo absoluto' },
        ]}
        onChange={(m) => mut((d) => void (d.mode = m))}
      />
      <p className="note">
        Articular: ángulo anatómico de la articulación proximal según su convención. Absoluto: ángulo del segmento desde la horizontal +x.
      </p>
      <div className="pn-keys">
        <span className="note">Posición</span>
        <span className="note">Ángulo</span>
        <span />
        {keys.map((k, i) => (
          <KeyRow
            key={i}
            t={k.t}
            angle={k.angle}
            canRemove={keys.length > 1}
            onT={(v) => setKey(i, { t: v })}
            onAngle={(v) => setKey(i, { angle: v })}
            onRemove={() =>
              mut((d) => {
                sorted(d);
                d.keys.splice(i, 1);
              })
            }
          />
        ))}
      </div>
      <div className="row wrap">
        <button
          type="button"
          className="btn sm"
          onClick={() =>
            mut((d) => {
              sorted(d);
              // Punto medio entre las dos claves más separadas (o tras la última).
              let at = 0;
              let best = -1;
              for (let i = 0; i < d.keys.length - 1; i++) {
                const gap = d.keys[i + 1].t - d.keys[i].t;
                if (gap > best) {
                  best = gap;
                  at = i;
                }
              }
              if (d.keys.length >= 2) {
                const a = d.keys[at];
                const b = d.keys[at + 1];
                d.keys.splice(at + 1, 0, { t: (a.t + b.t) / 2, angle: (a.angle + b.angle) / 2 });
              } else {
                const a = d.keys[0] ?? { t: 0, angle: 0 };
                d.keys.push({ t: a.t < 1 ? 1 : 0, angle: a.angle });
                sorted(d);
              }
            })
          }
        >
          Añadir clave
        </button>
        <button
          type="button"
          className="btn danger sm"
          onClick={() => {
            edit((s) => {
              s.motion.drivers = s.motion.drivers.filter((x) => x.id !== driverId);
            });
            const sel = useStore.getState().selection;
            if (sel?.kind === 'driver') useStore.getState().select(null);
          }}
        >
          Quitar del recorrido
        </button>
      </div>
    </Block>
  );
}

function KeyRow({
  t,
  angle,
  canRemove,
  onT,
  onAngle,
  onRemove,
}: {
  t: number;
  angle: number;
  canRemove: boolean;
  onT: (v: number) => void;
  onAngle: (v: number) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <NumField kind="percent" value={t} min={0} max={1} onCommit={onT} />
      <NumField kind="angle" value={angle} onCommit={onAngle} />
      <button type="button" className="btn ghost sm" disabled={!canRemove} aria-label="Quitar clave" title="Quitar clave" onClick={onRemove}>
        Quitar
      </button>
    </>
  );
}

function DriverSelection({ id }: { id: Id }) {
  const { sc } = useModel();
  const drv = sc.motion.drivers.find((d) => d.id === id);
  if (!drv) return null;
  return (
    <div className="pn">
      <Header sel={{ kind: 'driver', id }} title={`Movimiento de ${segName(sc, drv.segmentId)}`} />
      <Section title="Recorrido">
        <DriverEditor driverId={id} />
      </Section>
    </div>
  );
}

// ───────── segmento ─────────

function SegmentEditor({ id }: { id: Id }) {
  const { sc, tree, km, pose } = useModel();
  const edit = useEdit();
  const geo = useGeoEdit();
  const select = useStore((s) => s.select);
  const seg = seg2(sc, id);
  if (!seg) return null;
  const a = pose.pos.get(seg.a);
  const b = pose.pos.get(seg.b);
  const length = a && b ? len(sub(b, a)) : 0;
  const ang = a && b ? angleOf(sub(b, a)) : 0;
  const drv = sc.motion.drivers.find((d) => d.segmentId === id);
  const driven = km.drivers.some((x) => x.segId === id);
  const nodeOptions = (other: Id) => sc.nodes.map((n) => ({ value: n.id, label: n.name, disabled: n.id === other }));
  const parentNode = tree.segParent.get(id);
  const inTree = parentNode !== undefined;

  const createDriver = () => {
    if (!inTree || parentNode === undefined) return;
    const joint = tree.parentSeg.has(parentNode);
    const a0 = joint ? (jointAngles(sc, km, pose.pos, parentNode).anatomical ?? 0) : ang;
    const driver: Driver = {
      id: uid('drv'),
      segmentId: id,
      mode: joint ? 'joint' : 'absolute',
      keys: [
        { t: 0, angle: a0 },
        { t: 1, angle: a0 + Math.PI / 3 },
      ],
    };
    edit((d) => {
      d.motion.drivers.push(driver);
    });
  };

  return (
    <div className="pn">
      <Header sel={{ kind: 'segment', id }} title={seg.name} />
      <Section title="Datos">
        <Block>
          <TextField
            label="Nombre"
            value={seg.name}
            onCommit={(v) =>
              edit((d) => {
                const s = seg2(d, id);
                if (s && v.trim()) s.name = v.trim();
              })
            }
          />
          <div className="grid2">
            <SelectField
              label="Extremo A"
              value={seg.a}
              options={nodeOptions(seg.b)}
              onChange={(v) =>
                geo((d) => {
                  const s = seg2(d, id);
                  if (s && v !== s.b) s.a = v;
                })
              }
            />
            <SelectField
              label="Extremo B"
              value={seg.b}
              options={nodeOptions(seg.a)}
              onChange={(v) =>
                geo((d) => {
                  const s = seg2(d, id);
                  if (s && v !== s.a) s.b = v;
                })
              }
            />
          </div>
          <div className="grid2">
            <NumField label="Longitud" kind="length" value={length} min={0.001} onCommit={(v) => geo((d) => setSegmentLength(d, id, v))} />
            <NumField
              label="Ángulo desde +x"
              kind="angle"
              value={ang}
              disabled={driven}
              onCommit={(v) => geo((d) => setSegmentAngle(d, id, v))}
            />
          </div>
          {driven && <p className="note">El ángulo de este segmento lo controla el recorrido.</p>}
          {sc.silhouette && (
            <NumField
              label="Ancho de la silueta"
              kind="length"
              min={0}
              value={sc.silhouette.widths[id] ?? 0}
              onCommit={(v) =>
                edit((d) => {
                  if (d.silhouette) d.silhouette.widths[id] = v;
                })
              }
            />
          )}
        </Block>
      </Section>
      <Section title="Recorrido">
        {drv ? (
          <Block>
            <DriverEditor driverId={drv.id} />
            <div>
              <button type="button" className="btn ghost sm" onClick={() => select({ kind: 'driver', id: drv.id })}>
                Abrir el movimiento por separado
              </button>
            </div>
          </Block>
        ) : inTree ? (
          <Block>
            <p className="note">Este segmento no se mueve en el recorrido. Puedes definir cómo gira entre el inicio y el final.</p>
            <div>
              <button type="button" className="btn sm" onClick={createDriver}>
                Mover este segmento en el recorrido
              </button>
            </div>
          </Block>
        ) : (
          <p className="note">El segmento no cuelga de la raíz del modelo, por lo que no se puede mover en el recorrido.</p>
        )}
      </Section>
    </div>
  );
}

// ───────── fuerza ─────────

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Segmento más cercano a un punto y su proyección (t, desplazamiento perpendicular). */
function projectOnNearestSegment(sc: Scenario, pos: Map<Id, V2>, p: V2): { segmentId: Id; t: number; offset: number } | null {
  let best: { segmentId: Id; t: number; offset: number; d: number } | null = null;
  for (const s of sc.segments) {
    const a = pos.get(s.a);
    const b = pos.get(s.b);
    if (!a || !b) continue;
    const ab = sub(b, a);
    const L = len(ab);
    if (L < 1e-9) continue;
    const u: V2 = [ab[0] / L, ab[1] / L];
    const ap = sub(p, a);
    const traw = dot(ap, u) / L;
    const t = clamp01(traw);
    const offset = cross(u, ap);
    const d = Math.hypot((traw - t) * L, offset);
    if (!best || d < best.d) best = { segmentId: s.id, t, offset, d };
  }
  return best ? { segmentId: best.segmentId, t: best.t, offset: best.offset } : null;
}

function nearestNodeId(sc: Scenario, pos: Map<Id, V2>, p: V2 | null): Id | null {
  let best: Id | null = null;
  let bd = Infinity;
  for (const n of sc.nodes) {
    const q = pos.get(n.id) ?? ([n.x, n.y] as V2);
    const d = p ? len(sub(q, p)) : 0;
    if (d < bd) {
      bd = d;
      best = n.id;
    }
  }
  return best;
}

function ForceEditor({ id }: { id: Id }) {
  const { sc, tree, pose, resolved, fmt } = useModel();
  const edit = useEdit();
  const setTab = useStore((s) => s.setTab);
  const force = sc.forces.find((f) => f.id === id);
  if (!force) return null;
  const rf = resolved.find((r) => r.force.id === id);
  const point = rf?.point ?? null;
  const mut = (fn: (f: Force) => void) =>
    edit((d) => {
      const f = d.forces.find((x) => x.id === id);
      if (f) fn(f);
    });
  const nodeOpts = sc.nodes.map((n) => ({ value: n.id, label: n.name }));
  const segOpts = sc.segments.map((s) => ({ value: s.id, label: s.name }));
  const jointOpts = sc.nodes.filter((n) => n.kind === 'joint').map((n) => ({ value: n.id, label: n.name }));
  const joints = sc.nodes.filter((n) => n.kind === 'joint');
  const att = force.attach;
  const dir = force.dir;
  const mag = force.mag;

  const setAttachKind = (k: 'node' | 'segment' | 'free') => {
    if (k === att.kind) return;
    if (k === 'node') {
      const nodeId = nearestNodeId(sc, pose.pos, point);
      if (nodeId) mut((f) => void (f.attach = { kind: 'node', nodeId }));
    } else if (k === 'segment') {
      const pr = point ? projectOnNearestSegment(sc, pose.pos, point) : null;
      const segmentId = pr?.segmentId ?? sc.segments[0]?.id;
      if (segmentId) mut((f) => void (f.attach = { kind: 'segment', segmentId, t: pr?.t ?? 0.5, offset: pr?.offset ?? 0 }));
    } else {
      mut((f) => void (f.attach = { kind: 'free', x: point?.[0] ?? 0, y: point?.[1] ?? 0 }));
    }
  };

  const setDirKind = (k: 'absolute' | 'toward' | 'relative') => {
    if (k === dir.kind) return;
    if (k === 'absolute') {
      const angle = rf?.dir ? Math.atan2(rf.dir[1], rf.dir[0]) : -Math.PI / 2;
      mut((f) => void (f.dir = { kind: 'absolute', angle }));
    } else if (k === 'toward') {
      const nodeId = sc.nodes[0]?.id;
      if (nodeId) mut((f) => void (f.dir = { kind: 'toward', nodeId }));
    } else {
      mut((f) => void (f.dir = { kind: 'relative', angle: 0 }));
    }
  };

  const setMagKind = (k: 'force' | 'mass' | 'equilibrium') => {
    if (k === mag.kind) return;
    if (k === 'force') {
      const value = rf && rf.known ? Math.abs(rf.magnitude) : 0;
      mut((f) => void (f.mag = { kind: 'force', value }));
    } else if (k === 'mass') {
      const m = rf && rf.known ? Math.abs(rf.magnitude) / G0 : 1;
      mut((f) => void (f.mag = { kind: 'mass', mass: m, factor: 1 }));
    } else {
      const pivot = sc.analysis.jointId ?? joints[0]?.id ?? sc.nodes[0]?.id;
      if (pivot) mut((f) => void (f.mag = { kind: 'equilibrium', pivotNodeId: pivot, scope: 'subtree' }));
    }
  };

  const segA = att.kind === 'segment' ? seg2(sc, att.segmentId) : undefined;

  return (
    <div className="pn">
      <Header sel={{ kind: 'force', id }} title={force.name} />
      <Section title="Datos">
        <Block>
          <TextField
            label="Nombre"
            value={force.name}
            onCommit={(v) =>
              mut((f) => {
                if (v.trim()) f.name = v.trim();
              })
            }
          />
          <SelectField
            label="Tipo"
            value={force.type}
            options={(Object.keys(FORCE_TYPE_LABEL) as ForceType[]).map((t) => ({ value: t, label: FORCE_TYPE_LABEL[t] }))}
            onChange={(t) =>
              mut((f) => {
                f.type = t;
                f.internal = FORCE_TYPE_INTERNAL[t];
              })
            }
          />
          <Check label="Fuerza interna (muscular)" checked={force.internal} onChange={(v) => mut((f) => void (f.internal = v))} />
        </Block>
      </Section>
      <Section title="Aplicación">
        <Block>
          <Segmented
            label="Punto de aplicación"
            value={att.kind}
            options={[
              { value: 'node', label: 'Nodo' },
              { value: 'segment', label: 'Segmento' },
              { value: 'free', label: 'Punto libre' },
            ]}
            onChange={setAttachKind}
          />
          {att.kind === 'node' && (
            <SelectField
              label="Nodo"
              value={att.nodeId}
              options={nodeOpts}
              onChange={(v) => mut((f) => void (f.attach = { kind: 'node', nodeId: v }))}
            />
          )}
          {att.kind === 'segment' && (
            <>
              <SelectField
                label="Segmento"
                value={att.segmentId}
                options={segOpts}
                onChange={(v) =>
                  mut((f) => {
                    if (f.attach.kind === 'segment') f.attach.segmentId = v;
                  })
                }
              />
              <div className="grid2">
                <NumField
                  label={`Posición desde ${segA ? nodeName(sc, segA.a) : 'A'}`}
                  kind="percent"
                  min={0}
                  max={1}
                  value={att.t}
                  onCommit={(v) =>
                    mut((f) => {
                      if (f.attach.kind === 'segment') f.attach.t = v;
                    })
                  }
                />
                <NumField
                  label="Desplazamiento perpendicular"
                  kind="length"
                  value={att.offset ?? 0}
                  onCommit={(v) =>
                    mut((f) => {
                      if (f.attach.kind === 'segment') f.attach.offset = v;
                    })
                  }
                />
              </div>
            </>
          )}
          {att.kind === 'free' && (
            <div className="grid2">
              <NumField
                label="x"
                kind="length"
                value={att.x}
                onCommit={(v) =>
                  mut((f) => {
                    if (f.attach.kind === 'free') f.attach.x = v;
                  })
                }
              />
              <NumField
                label="y"
                kind="length"
                value={att.y}
                onCommit={(v) =>
                  mut((f) => {
                    if (f.attach.kind === 'free') f.attach.y = v;
                  })
                }
              />
            </div>
          )}
        </Block>
      </Section>
      <Section title="Dirección">
        <Block>
          <Segmented
            label="Tipo de dirección"
            value={dir.kind}
            options={[
              { value: 'absolute', label: 'Ángulo fijo' },
              { value: 'toward', label: 'Hacia un nodo' },
              { value: 'relative', label: 'Relativa a un segmento' },
            ]}
            onChange={setDirKind}
          />
          {dir.kind === 'absolute' && (
            <>
              <NumField
                label="Ángulo"
                kind="angle"
                value={dir.angle}
                onCommit={(v) =>
                  mut((f) => {
                    if (f.dir.kind === 'absolute') f.dir.angle = v;
                  })
                }
              />
              <p className="note">0° derecha, 90° arriba, −90° vertical hacia abajo (gravedad).</p>
            </>
          )}
          {dir.kind === 'toward' && (
            <>
              <SelectField label="Nodo de destino" value={dir.nodeId} options={nodeOpts} onChange={(v) => mut((f) => void (f.dir = { kind: 'toward', nodeId: v }))} />
              <p className="note">La fuerza apunta desde su punto de aplicación hacia este nodo (polea, origen muscular…).</p>
            </>
          )}
          {dir.kind === 'relative' && (
            <>
              <NumField
                label="Ángulo respecto al segmento"
                kind="angle"
                value={dir.angle}
                onCommit={(v) =>
                  mut((f) => {
                    if (f.dir.kind === 'relative') f.dir.angle = v;
                  })
                }
              />
              <SelectField
                label="Segmento de referencia"
                value={dir.segmentId ?? ''}
                options={[{ value: '', label: 'El segmento de aplicación' }, ...segOpts]}
                onChange={(v) =>
                  mut((f) => {
                    if (f.dir.kind === 'relative') f.dir.segmentId = v || undefined;
                  })
                }
              />
            </>
          )}
        </Block>
      </Section>
      <Section title="Magnitud">
        <Block>
          <Segmented
            label="Tipo de magnitud"
            value={mag.kind}
            options={[
              { value: 'force', label: 'Fuerza' },
              { value: 'mass', label: 'Masa' },
              { value: 'equilibrium', label: 'Equilibrio' },
            ]}
            onChange={setMagKind}
          />
          {mag.kind === 'force' && (
            <NumField
              label="Fuerza"
              kind="force"
              value={mag.value}
              onCommit={(v) =>
                mut((f) => {
                  if (f.mag.kind === 'force') f.mag.value = v;
                })
              }
            />
          )}
          {mag.kind === 'mass' && (
            <>
              <div className="grid2">
                <NumField
                  label="Masa"
                  kind="mass"
                  value={mag.mass}
                  onCommit={(v) =>
                    mut((f) => {
                      if (f.mag.kind === 'mass') f.mag.mass = v;
                    })
                  }
                />
                <NumField
                  label="Factor de transmisión (polea)"
                  kind="plain"
                  step={0.05}
                  value={mag.factor}
                  onCommit={(v) =>
                    mut((f) => {
                      if (f.mag.kind === 'mass') f.mag.factor = v;
                    })
                  }
                />
              </div>
              <Kv rows={[['F = m · g₀ · factor', fmt.force(mag.mass * G0 * mag.factor)]]} />
            </>
          )}
          {mag.kind === 'equilibrium' && (
            <>
              <SelectField
                label="Pivote"
                value={mag.pivotNodeId}
                options={jointOpts.length ? jointOpts : nodeOpts}
                onChange={(v) =>
                  mut((f) => {
                    if (f.mag.kind === 'equilibrium') f.mag.pivotNodeId = v;
                  })
                }
              />
              <Segmented
                label="Alcance del equilibrio"
                value={mag.scope}
                options={[
                  { value: 'subtree', label: 'Parte distal (músculo)' },
                  { value: 'all', label: 'Todo el sistema (reacción)' },
                ]}
                onChange={(v) =>
                  mut((f) => {
                    if (f.mag.kind === 'equilibrium') f.mag.scope = v;
                  })
                }
              />
              <p className="note">La magnitud se calcula para que ΣM = 0 respecto al pivote.</p>
            </>
          )}
          <Kv rows={[['Magnitud actual', rf && rf.known ? fmt.force(rf.magnitude) : '—']]} />
          {rf?.message && <div className={`msg ${rf.status === 'error' ? 'err' : 'warn'}`}>{rf.message}</div>}
        </Block>
      </Section>
      <Section title="Visualización">
        <Check label="Mostrar línea de acción" checked={force.showLine} onChange={(v) => mut((f) => void (f.showLine = v))} />
      </Section>
      <Section title="Inclusión en el análisis">
        <Block>
          <p className="note">Por defecto se incluyen las fuerzas que actúan sobre la parte distal de cada articulación (diagrama de sólido libre).</p>
          {joints.length === 0 && <p className="note">No hay articulaciones en el modelo.</p>}
          {joints.map((j) => {
            const inc = isIncluded(tree, sc, force, j.id);
            const key = includeKey(j.id, id);
            const overridden = sc.analysis.include[key] !== undefined;
            return (
              <div className="row" key={j.id} style={{ justifyContent: 'space-between' }}>
                <Check
                  label={j.name}
                  checked={inc.included}
                  onChange={(v) =>
                    edit((d) => {
                      d.analysis.include[key] = v;
                    })
                  }
                />
                {overridden && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() =>
                      edit((d) => {
                        delete d.analysis.include[key];
                      })
                    }
                  >
                    Automático
                  </button>
                )}
              </div>
            );
          })}
        </Block>
      </Section>
      <div>
        <button
          type="button"
          className="btn sm"
          onClick={() => {
            edit((d) => {
              d.analysis.forceId = id;
            });
            setTab('analysis');
          }}
        >
          Analizar esta fuerza
        </button>
      </div>
    </div>
  );
}

// ───────── medidas ─────────

const ANGLE_KIND_TEXT: Record<string, string> = {
  three: 'Ángulo entre las dos direcciones que parten del vértice hacia los otros dos puntos.',
  segForce: 'Ángulo entre la dirección del segmento y la fuerza.',
  segRef: 'Ángulo entre la dirección del segmento y la horizontal o la vertical.',
  segSeg: 'Ángulo entre las direcciones de dos segmentos, aunque no compartan articulación.',
};
const DIST_KIND_TEXT: Record<string, string> = {
  nodes: 'Distancia en línea recta entre dos nodos.',
  nodeForceLine: 'Distancia perpendicular del nodo a la línea de acción de la fuerza (brazo de momento).',
  nodeSegmentLine: 'Distancia perpendicular del nodo a la recta que contiene el segmento.',
};

function AngleInfo({ id }: { id: Id }) {
  const { sc, pose, resolved, fmt } = useModel();
  const m = sc.angles.find((x) => x.id === id);
  if (!m) return null;
  const v = measureAngle(sc, pose.pos, resolved, m);
  return (
    <div className="pn">
      <Header sel={{ kind: 'angle', id }} title={v.desc} />
      <Section title="Medida">
        <Kv rows={[['Valor actual', v.value === null ? '—' : fmt.angle(v.value)]]} />
        <p className="note">{ANGLE_KIND_TEXT[m.kind]}</p>
      </Section>
    </div>
  );
}

function DistanceInfo({ id }: { id: Id }) {
  const { sc, pose, resolved, fmt } = useModel();
  const m = sc.distances.find((x) => x.id === id);
  if (!m) return null;
  const v = measureDistance(sc, pose.pos, resolved, m);
  return (
    <div className="pn">
      <Header sel={{ kind: 'distance', id }} title={v.desc} />
      <Section title="Medida">
        <Kv rows={[['Valor actual', v.value === null ? '—' : fmt.length(v.value)]]} />
        <p className="note">{DIST_KIND_TEXT[m.kind]}</p>
      </Section>
    </div>
  );
}

// ───────── referencia ─────────

function RefEditor({ id }: { id: Id }) {
  const { sc, fmt } = useModel();
  const edit = useEdit();
  const r = sc.refs.find((x) => x.id === id);
  if (!r) return null;
  const set = (patch: Partial<{ x1: number; y1: number; x2: number; y2: number }>) =>
    edit((d) => {
      const x = d.refs.find((q) => q.id === id);
      if (x) Object.assign(x, patch);
    });
  return (
    <div className="pn">
      <Header sel={{ kind: 'ref', id }} title={r.name} />
      <Section title="Datos">
        <Block>
          <TextField
            label="Nombre"
            value={r.name}
            onCommit={(v) =>
              edit((d) => {
                const x = d.refs.find((q) => q.id === id);
                if (x && v.trim()) x.name = v.trim();
              })
            }
          />
          <div className="grid2">
            <NumField label="x1" kind="length" value={r.x1} onCommit={(v) => set({ x1: v })} />
            <NumField label="y1" kind="length" value={r.y1} onCommit={(v) => set({ y1: v })} />
            <NumField label="x2" kind="length" value={r.x2} onCommit={(v) => set({ x2: v })} />
            <NumField label="y2" kind="length" value={r.y2} onCommit={(v) => set({ y2: v })} />
          </div>
          <Kv rows={[['Longitud', fmt.length(len([r.x2 - r.x1, r.y2 - r.y1]))]]} />
        </Block>
      </Section>
    </div>
  );
}

// ───────── restricción ─────────

function ConstraintEditor({ id }: { id: Id }) {
  const { sc, pose } = useModel();
  const edit = useEdit();
  const c = sc.motion.constraints.find((x) => x.id === id);
  if (!c) return null;
  const mut = (fn: (c: Constraint) => void) =>
    edit((d) => {
      const x = d.motion.constraints.find((q) => q.id === id);
      if (x) fn(x);
    });
  const p = pose.pos.get(c.nodeId) ?? ([0, 0] as V2);
  const t = c.target;
  const setTargetKind = (k: ConstraintTarget['kind']) => {
    if (k === t.kind) return;
    const next: ConstraintTarget =
      k === 'x'
        ? { kind: 'x', x: p[0] }
        : k === 'y'
          ? { kind: 'y', y: p[1] }
          : k === 'point'
            ? { kind: 'point', x: p[0], y: p[1] }
            : { kind: 'line', x1: p[0] - 0.5, y1: p[1], x2: p[0] + 0.5, y2: p[1] };
    mut((x) => void (x.target = next));
  };
  const setT = (patch: Record<string, number>) =>
    mut((x) => {
      Object.assign(x.target, patch);
    });
  return (
    <div className="pn">
      <Header sel={{ kind: 'constraint', id }} title={c.name} />
      <Section title="Datos">
        <Block>
          <TextField
            label="Nombre"
            value={c.name}
            onCommit={(v) =>
              mut((x) => {
                if (v.trim()) x.name = v.trim();
              })
            }
          />
          <SelectField
            label="Nodo restringido"
            value={c.nodeId}
            options={sc.nodes.map((n) => ({ value: n.id, label: n.name }))}
            onChange={(v) => mut((x) => void (x.nodeId = v))}
          />
          <Check label="Activada" checked={c.enabled} onChange={(v) => mut((x) => void (x.enabled = v))} />
        </Block>
      </Section>
      <Section title="Objetivo">
        <Block>
          <Segmented
            label="Tipo de objetivo"
            value={t.kind}
            options={[
              { value: 'x', label: 'x fija' },
              { value: 'y', label: 'y fija' },
              { value: 'point', label: 'Punto' },
              { value: 'line', label: 'Recta' },
            ]}
            onChange={setTargetKind}
          />
          {t.kind === 'x' && <NumField label="x" kind="length" value={t.x} onCommit={(v) => setT({ x: v })} />}
          {t.kind === 'y' && <NumField label="y" kind="length" value={t.y} onCommit={(v) => setT({ y: v })} />}
          {t.kind === 'point' && (
            <div className="grid2">
              <NumField label="x" kind="length" value={t.x} onCommit={(v) => setT({ x: v })} />
              <NumField label="y" kind="length" value={t.y} onCommit={(v) => setT({ y: v })} />
            </div>
          )}
          {t.kind === 'line' && (
            <div className="grid2">
              <NumField label="x1" kind="length" value={t.x1} onCommit={(v) => setT({ x1: v })} />
              <NumField label="y1" kind="length" value={t.y1} onCommit={(v) => setT({ y1: v })} />
              <NumField label="x2" kind="length" value={t.x2} onCommit={(v) => setT({ x2: v })} />
              <NumField label="y2" kind="length" value={t.y2} onCommit={(v) => setT({ y2: v })} />
            </div>
          )}
        </Block>
      </Section>
      <Section title="Segmentos que ajusta el solver">
        <Block>
          <p className="note">El solver ajusta los ángulos de estos segmentos para cumplir la restricción en todo el recorrido.</p>
          {sc.segments.map((s) => (
            <Check
              key={s.id}
              label={s.name}
              checked={c.adjust.includes(s.id)}
              onChange={(v) =>
                mut((x) => {
                  x.adjust = v ? [...x.adjust.filter((q) => q !== s.id), s.id] : x.adjust.filter((q) => q !== s.id);
                })
              }
            />
          ))}
          {!sc.segments.length && <p className="note">No hay segmentos en el modelo.</p>}
        </Block>
      </Section>
    </div>
  );
}

// ───────── trazas de los planos ─────────

function GuidesEditor() {
  const { sc, pose } = useModel();
  const edit = useEdit();
  const layers = useStore((s) => s.layers);
  const setLayer = useStore((s) => s.setLayer);
  const g = sc.guides;
  const init = () => {
    const j = sc.analysis.jointId ? pose.pos.get(sc.analysis.jointId) : undefined;
    return { x: j?.[0] ?? 0, y: j?.[1] ?? 0, angle: Math.PI / 2 };
  };
  const set = (patch: Partial<{ x: number; y: number; angle: number }>) =>
    edit((d) => {
      d.guides = { ...(d.guides ?? init()), ...patch };
    });
  const select = useStore((s) => s.select);
  return (
    <div className="pn">
      <div className="pn-head">
        <div className="pn-head-title">
          <small>Elemento</small>
          <strong>Trazas de los planos</strong>
        </div>
        <div className="row wrap">
          <button type="button" className="btn ghost sm" onClick={() => select(null)}>
            Volver al modelo
          </button>
        </div>
      </div>
      <Section title="Trazas de los planos">
        <Block>
          <p className="note">Centro y dirección del eje corporal principal con el que se dibujan las trazas de los planos anatómicos.</p>
          {g ? (
            <>
              <div className="grid2">
                <NumField label="Centro x" kind="length" value={g.x} onCommit={(v) => set({ x: v })} />
                <NumField label="Centro y" kind="length" value={g.y} onCommit={(v) => set({ y: v })} />
              </div>
              <NumField label="Dirección" kind="angle" value={g.angle} onCommit={(v) => set({ angle: v })} />
              <div>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    edit((d) => {
                      d.guides = null;
                    })
                  }
                >
                  Automático
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="note">Ahora se colocan automáticamente.</p>
              <div>
                <button type="button" className="btn sm" onClick={() => set({})}>
                  Colocar a mano
                </button>
              </div>
            </>
          )}
          <Check label="Mostrar trazas" checked={layers.planes} onChange={(v) => setLayer('planes', v)} />
        </Block>
      </Section>
    </div>
  );
}

function MediaEditor() {
  const select = useStore((s) => s.select);
  return (
    <div className="pn">
      <div className="pn-head">
        <div className="pn-head-title">
          <small>Elemento</small>
          <strong>Foto o vídeo de referencia</strong>
        </div>
        <div className="row wrap">
          <button type="button" className="btn ghost sm" onClick={() => select(null)}>
            Volver al modelo
          </button>
        </div>
      </div>
      <MediaSection />
    </div>
  );
}

// ───────── raíz ─────────

export function ElementPanel() {
  const selection = useStore((s) => s.selection);
  const { sc } = useModel();
  if (!selection) return <Outline />;
  const { kind, id } = selection;
  switch (kind) {
    case 'node':
      return <NodeEditor key={id} id={id} />;
    case 'segment':
      return <SegmentEditor key={id} id={id} />;
    case 'force':
      return <ForceEditor key={id} id={id} />;
    case 'angle':
      return <AngleInfo id={id} />;
    case 'distance':
      return <DistanceInfo id={id} />;
    case 'ref':
      return <RefEditor key={id} id={id} />;
    case 'constraint':
      return <ConstraintEditor key={id} id={id} />;
    case 'driver':
      return <DriverSelection id={id} />;
    case 'media':
      return <MediaEditor />;
    case 'guides':
      return <GuidesEditor key={sc.id} />;
  }
}
