/**
 * Pestaña «Análisis»: momento en la articulación elegida, en la posición actual del recorrido.
 * Muestra el momento externo neto, el interno necesario (y el grupo muscular que lo produce),
 * la tabla de fuerzas y el detalle de la fuerza elegida con las fórmulas sustituidas:
 * M = F·d⊥ y M = r × F (escalar en 2D; vector (0, 0, Mz) en 3D).
 */
import type { ReactNode } from 'react';
import type { Id, JointConvention, MuscleGroup } from '../../core/model';
import { includeKey, rotationLabel, type ForceMoment } from '../../core/analysis';
import { jointAngles } from '../../core/kinematics';
import { useModel } from '../../state/model';
import { useStore } from '../../state/store';
import { measureAngle, measureDistance } from '../../state/measures';
import { Kv, Section, SelectField } from '../ui';

const SIDE_LABEL: Record<ForceMoment['side'], string> = {
  distal: 'lado distal',
  proximal: 'lado proximal',
  joint: 'sobre el eje',
  unknown: 'fuera del árbol',
};

function actionOf(conv: JointConvention, Mz: number): { label: string; group?: MuscleGroup } {
  if (Math.abs(Mz) < 1e-9) return { label: 'Sin tendencia de giro' };
  const positive = Math.sign(Mz) * conv.positiveSense > 0;
  return { label: positive ? conv.positiveLabel : conv.negativeLabel, group: positive ? conv.muscles?.positive : conv.muscles?.negative };
}

function Big({ label, value, sub, tone }: { label: string; value: string; sub?: ReactNode; tone: 'ext' | 'int' }) {
  return (
    <div style={{ display: 'grid', gap: 2, padding: '10px 12px', borderRadius: 'var(--r-md)', background: 'var(--panel-2)', border: '1px solid var(--line)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-2)', fontSize: 12.5 }}>
        <span className="keyline" style={{ background: 'var(--c-force)', opacity: tone === 'int' ? 0.65 : 1, ...(tone === 'int' ? { backgroundImage: 'repeating-linear-gradient(90deg, var(--c-force) 0 4px, transparent 4px 7px)', background: undefined } : {}) }} />
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 650, fontVariantNumeric: 'tabular-nums', fontVariationSettings: "'wdth' 88", letterSpacing: '-0.01em' }}>{value}</div>
      {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>{sub}</div>}
    </div>
  );
}

/** Barras comparativas: distancia al eje |r| frente a brazo de momento d⊥. */
function ArmBars({ rows }: { rows: { label: string; value: number; text: string; color: string }[] }) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {rows.map((r) => (
        <div key={r.label} style={{ display: 'grid', gap: 3 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
            <span style={{ color: 'var(--ink-2)' }}>{r.label}</span>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{r.text}</span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--panel-3)' }}>
            <div style={{ width: `${Math.max(0.5, (100 * r.value) / max)}%`, height: '100%', borderRadius: 3, background: r.color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AnalysisPanel() {
  const { sc, ja, km, pose, rom, romStale, fmt, resolved, t } = useModel();
  const updateScenario = useStore((s) => s.updateScenario);
  const setT = useStore((s) => s.setT);
  const select = useStore((s) => s.select);

  const joints = sc.nodes.filter((n) => n.kind === 'joint');
  if (!joints.length) {
    return (
      <div className="side-body">
        <Section title="Análisis">
          <p className="note">Para calcular momentos hace falta al menos una articulación (herramienta J) y una fuerza (F). También puedes abrir un ejercicio de la biblioteca.</p>
        </Section>
      </div>
    );
  }

  const jointId = sc.analysis.jointId;
  const jointName = sc.nodes.find((n) => n.id === jointId)?.name ?? '—';
  const fm = ja?.forces.find((f) => f.forceId === sc.analysis.forceId) ?? null;
  const conv = ja?.conv;

  // Máximo del momento externo en el recorrido.
  let romMax: { v: number; t: number; angle: number | null } | null = null;
  if (rom && jointId) {
    for (const p of rom.points) {
      const v = p.joints[jointId]?.externalNet ?? 0;
      if (!romMax || Math.abs(v) > Math.abs(romMax.v)) romMax = { v, t: p.t, angle: p.joints[jointId]?.anatomical ?? null };
    }
  }

  const setJoint = (id: Id) =>
    updateScenario((d) => {
      d.analysis.jointId = id;
    });
  const setForce = (id: Id) =>
    updateScenario((d) => {
      d.analysis.forceId = id || null;
    });
  const toggleInclude = (f: ForceMoment) =>
    updateScenario((d) => {
      if (!jointId) return;
      const key = includeKey(jointId, f.forceId);
      const next = !f.included;
      if (next === f.autoIncluded) delete d.analysis.include[key];
      else d.analysis.include[key] = next;
    });

  const ext = ja ? actionOf(ja.conv, ja.externalNet) : null;
  const int = ja ? actionOf(ja.conv, ja.requiredInternal) : null;
  const angInfo = jointId ? jointAngles(sc, km, pose.pos, jointId) : null;
  const issues = [
    ...km.issues,
    ...(!pose.converged ? ['Las restricciones no se cumplen en esta posición: la pose mostrada es la más próxima posible.'] : []),
    ...(rom && !rom.allConverged ? ['En algún punto del recorrido las restricciones no se cumplen del todo.'] : []),
    ...resolved.filter((r) => r.status !== 'ok' && r.message).map((r) => `${r.force.name}: ${r.message}`),
  ];

  return (
    <div className="side-body" style={{ opacity: romStale ? 0.85 : 1 }}>
      <Section title="Articulación y fuerza">
        <div className="grid2">
          <SelectField label="Articulación" value={jointId ?? ''} options={joints.map((n) => ({ value: n.id, label: n.name }))} onChange={setJoint} />
          <SelectField
            label="Fuerza en detalle"
            value={sc.analysis.forceId ?? ''}
            options={[{ value: '', label: '—' }, ...sc.forces.map((f) => ({ value: f.id, label: f.name }))]}
            onChange={setForce}
          />
        </div>
        {angInfo && angInfo.anatomical !== null && conv && (
          <p className="note" style={{ margin: 0 }}>
            Ángulo de {jointName.toLowerCase()}: <strong>{fmt.angle(angInfo.anatomical)}</strong> de {conv.positiveLabel.toLowerCase()}
            {angInfo.interior !== null && <> · ángulo interno entre segmentos {fmt.angle(angInfo.interior)}</>}
            {rom && <> · posición {Math.round(t * 100)} % del recorrido</>}
          </p>
        )}
      </Section>

      {ja && ext && int && (
        <Section title={`Momentos en ${jointName.toLowerCase()}`}>
          <Big
            tone="ext"
            label="Momento externo neto (cargas, cables, máquinas, pesos)"
            value={fmt.torque(ja.externalNet)}
            sub={
              <>
                Tiende a producir <strong>{ext.label.toLowerCase()}</strong> · giro {rotationLabel(ja.externalNet).split(' (')[0]}
              </>
            }
          />
          <Big
            tone="int"
            label="Momento interno necesario (músculos)"
            value={fmt.torque(ja.requiredInternal)}
            sub={
              Math.abs(ja.requiredInternal) < 1e-9 ? (
                'No hace falta momento muscular en esta posición.'
              ) : (
                <>
                  Acción <strong>{int.label.toLowerCase()}</strong>
                  {int.group ? (
                    <>
                      {' '}
                      · <strong>{int.group.group}</strong>
                      {int.group.muscles.length > 0 && <> ({int.group.muscles.join(', ')})</>}
                    </>
                  ) : (
                    ' · grupo muscular no definido en esta articulación'
                  )}
                </>
              )
            }
          />
          <p className="note" style={{ margin: 0 }}>
            En estática, el momento interno equilibra al externo: M<sub>int</sub> = −ΣM<sub>ext</sub>. Convenio: antihorario positivo (eje z hacia la cámara).
            {Math.abs(ja.internalNet) > 1e-9 && <> Las fuerzas internas dibujadas suman {fmt.torque(ja.internalNet)}.</>}
          </p>
          {romMax && (
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="note">
                Máximo en el recorrido: <strong>{fmt.torque(romMax.v)}</strong>
                {romMax.angle !== null && <> a {fmt.angle(romMax.angle)}</>} ({Math.round(romMax.t * 100)} %)
              </span>
              <button className="btn sm" onClick={() => setT(romMax!.t)} disabled={Math.abs(romMax.t - t) < 1e-3}>
                Ir a esa posición
              </button>
            </div>
          )}
        </Section>
      )}

      {ja && (
        <Section title="Fuerzas" aside={<small>marca las que entran en el cálculo</small>}>
          {ja.forces.length === 0 ? (
            <p className="note">No hay fuerzas. Crea una con la herramienta Fuerza (F).</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 22 }} aria-label="Incluida" />
                  <th>Fuerza</th>
                  <th className="n">F</th>
                  <th className="n">d⊥</th>
                  <th className="n">M</th>
                </tr>
              </thead>
              <tbody>
                {ja.forces.map((f) => (
                  <tr key={f.forceId} className={`clickable${f.forceId === sc.analysis.forceId ? ' is-sel' : ''}`} onClick={() => setForce(f.forceId)} style={{ opacity: f.included ? 1 : 0.55 }}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={f.included}
                        onChange={() => toggleInclude(f)}
                        aria-label={`Incluir ${f.name} en el cálculo`}
                        title={f.autoIncluded ? 'Incluida automáticamente (actúa sobre el lado distal)' : 'Excluida automáticamente'}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="keyline" style={{ background: 'var(--c-force)', opacity: f.internal ? 0.6 : 1 }} />
                        <span>{f.name}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>
                        {f.internal ? 'interna' : 'externa'} · {SIDE_LABEL[f.side]}
                        {f.status !== 'ok' && ' · revisar'}
                      </div>
                    </td>
                    <td className="n">{f.valid ? fmt.force(Math.abs(f.F), false) : '—'}</td>
                    <td className="n">{f.valid ? fmt.length(f.momentArm, false) : '—'}</td>
                    <td className="n">{f.valid ? fmt.torque(f.Mz, false) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  <td colSpan={3}>ΣM externos incluidos</td>
                  <td className="n">
                    <strong>{fmt.torque(ja.externalNet, false)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
          <p className="note" style={{ margin: 0 }}>
            Unidades: F en {fmt.units.force}, d⊥ en {fmt.units.length}, M en {fmt.units.torque}. Por defecto entran las fuerzas que actúan sobre el lado distal de la articulación.
          </p>
        </Section>
      )}

      {ja && fm && conv && <ForceDetail fm={fm} conv={conv} jointName={jointName} />}

      {(sc.angles.length > 0 || sc.distances.length > 0) && (
        <Section title="Medidas">
          <Kv
            rows={[
              ...sc.angles.map((m) => {
                const v = measureAngle(sc, pose.pos, resolved, m);
                return [
                  <button key={m.id} className="btn ghost sm" style={{ padding: 0, height: 'auto' }} onClick={() => select({ kind: 'angle', id: m.id })}>
                    {v.desc}
                  </button>,
                  v.value === null ? '—' : fmt.angle(v.value),
                ] as [ReactNode, ReactNode];
              }),
              ...sc.distances.map((m) => {
                const v = measureDistance(sc, pose.pos, resolved, m);
                return [
                  <button key={m.id} className="btn ghost sm" style={{ padding: 0, height: 'auto' }} onClick={() => select({ kind: 'distance', id: m.id })}>
                    {v.desc}
                  </button>,
                  v.value === null ? '—' : fmt.length(v.value),
                ] as [ReactNode, ReactNode];
              }),
            ]}
          />
        </Section>
      )}

      {issues.length > 0 && (
        <Section title="Avisos del modelo">
          {issues.map((m, i) => (
            <div key={i} className="msg warn">
              {m}
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

function ForceDetail({ fm, conv, jointName }: { fm: ForceMoment; conv: JointConvention; jointName: string }) {
  const { sc, fmt } = useModel();
  const force = sc.forces.find((f) => f.id === fm.forceId);
  const attachSeg = force?.attach.kind === 'segment' ? sc.segments.find((s) => s.id === (force.attach as { segmentId: Id }).segmentId) : null;
  let segLen: number | null = null;
  if (attachSeg) {
    const a = sc.nodes.find((n) => n.id === attachSeg.a);
    const b = sc.nodes.find((n) => n.id === attachSeg.b);
    if (a && b) segLen = Math.hypot(b.x - a.x, b.y - a.y);
  }
  const n = (v: number, d = 4) => fmt.num(v, d);
  const sinT = Math.sin(fm.thetaRF);
  const action = fm.tendency === 'none' ? 'ninguna' : (fm.tendency === 'positive' ? conv.positiveLabel : conv.negativeLabel).toLowerCase();

  if (!fm.valid) {
    return (
      <Section title={`Fuerza: ${fm.name}`}>
        <div className="msg err">{fm.message ?? 'La fuerza no está completamente definida.'}</div>
      </Section>
    );
  }

  return (
    <Section title={`Fuerza: ${fm.name}`} aside={<small>{fm.typeLabel.toLowerCase()} · {fm.internal ? 'interna' : 'externa'}</small>}>
      <Kv
        rows={[
          ['Magnitud F', fmt.force(Math.abs(fm.F))],
          ['Componentes (Fx, Fy)', `${fmt.force(fm.Fvec[0], false)} ; ${fmt.force(fm.Fvec[1], false)} ${fmt.units.force}`],
          ['Vector posición r (rx, ry)', `${fmt.length(fm.r[0], false)} ; ${fmt.length(fm.r[1], false)} ${fmt.units.length}`],
          ['Ángulo entre r y F (θ)', `${fmt.angle(fm.thetaRF)} · sen θ = ${fmt.num(sinT, 3)}`],
          ...(fm.applicationAngle !== null ? ([['Ángulo de aplicación sobre el segmento', fmt.angle(fm.applicationAngle)]] as [string, string][]) : []),
          ['Lado de la articulación', SIDE_LABEL[fm.side]],
        ]}
      />
      <ArmBars
        rows={[
          { label: 'Distancia del eje al punto de aplicación |r|', value: fm.rLen, text: fmt.length(fm.rLen), color: 'var(--c-measure)' },
          { label: 'Brazo de momento d⊥ (perpendicular a la línea de acción)', value: fm.momentArm, text: fmt.length(fm.momentArm), color: 'var(--c-arm)' },
          ...(segLen !== null && attachSeg ? [{ label: `Longitud del segmento «${attachSeg.name}» (no es el brazo)`, value: segLen, text: fmt.length(segLen), color: 'var(--c-seg)' }] : []),
        ]}
      />
      <p className="note" style={{ margin: 0 }}>
        d⊥ = |r| · sen θ = {fmt.length(fm.rLen)} × {fmt.num(sinT, 3)} = {fmt.length(fm.momentArm)}. El brazo de momento es la distancia perpendicular desde el eje de «{jointName}» a la línea de acción, no la distancia al punto de aplicación ni la longitud del segmento.
      </p>
      <div className="formula" aria-label="Fórmulas del momento">
        <div>
          <span className="lhs">|M| = F · d⊥ =</span> {fmt.newtons(Math.abs(fm.F))} × {fmt.meters(fm.momentArm)} = <strong>{fmt.newtonMeters(Math.abs(fm.F) * fm.momentArm)}</strong>
        </div>
        <div>
          <span className="lhs">Mz = rx·Fy − ry·Fx =</span> ({n(fm.r[0])})({n(fm.Fvec[1], 2)}) − ({n(fm.r[1])})({n(fm.Fvec[0], 2)}) = <strong>{fmt.newtonMeters(fm.Mz)}</strong>
        </div>
        <div>
          <span className="lhs">M = r × F =</span> (0 ; 0 ; {fmt.num(fm.Mz, 2)}) N·m
        </div>
        {fmt.units.torque !== 'N·m' && (
          <div>
            <span className="lhs">En {fmt.units.torque}:</span> Mz = {fmt.torque(fm.Mz)}
          </div>
        )}
      </div>
      <p className="note" style={{ margin: 0 }}>
        Giro {rotationLabel(fm.Mz)}. Sobre «{jointName}» tiende a producir <strong>{action}</strong>
        {!fm.included && ' (no incluida en el momento neto)'}.
      </p>
      {fm.equilibrium && (
        <div className="formula">
          <div>
            <span className="lhs">Equilibrio (ΣM = 0) respecto a «{sc.nodes.find((x) => x.id === fm.equilibrium!.pivotId)?.name}»:</span>
          </div>
          <div>
            F = −M<sub>otras</sub> / m₁ = −({fmt.num(fm.equilibrium.otherMoment, 3)}) / ({fmt.num(fm.equilibrium.unitMoment, 4)}) = <strong>{fmt.newtons(fm.F)}</strong>
          </div>
          <div className="lhs" style={{ whiteSpace: 'normal' }}>
            m₁: momento que produce 1 N de esta fuerza (su brazo con signo, m). M<sub>otras</sub>: momento de las demás fuerzas consideradas
            {fm.equilibrium.scope === 'subtree' ? ' que actúan sobre el lado distal' : ''}.
            {fm.F < 0 && ' F negativa: el sentido real es el contrario al dibujado.'}
          </div>
        </div>
      )}
      {fm.status !== 'ok' && fm.message && <div className={`msg ${fm.status === 'error' ? 'err' : 'warn'}`}>{fm.message}</div>}
      {fm.momentArm < 1e-6 && <div className="msg info">La línea de acción pasa por el eje: el brazo de momento es cero y la fuerza no produce momento en esta articulación.</div>}
    </Section>
  );
}
