import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, Check, Section } from '../ui';
import { useStore } from '../../state/store';
import { computeModel, hasMotion } from '../../state/model';
import { absMax, muscleBands, zeroCrossings } from '../../state/romSeries';
import type { Scenario } from '../../core/model';
import type { RomData } from '../../core/rom';
import { analyzePose, computeRom } from '../../core/rom';
import { evaluatePose } from '../../core/kinematics';
import { makeFormatter } from '../../core/units';
import { ScenarioCapture } from '../canvas/ScenarioCapture';

const MAX = 6;
const N = 61;

interface Stat {
  values: (number | null)[];
  isStatic: boolean;
  jointName: string;
  maxIdx: number | null;
  maxVal: number | null;
  maxPct: number | null;
  maxAngle: number | null;
  mean: number | null;
  crossings: number;
  dominant: string;
}

const cache = new WeakMap<Scenario, Stat>();

function computeStat(sc: Scenario): Stat {
  const hit = cache.get(sc);
  if (hit) return hit;
  const { km } = computeModel(sc);
  const joint = sc.analysis.jointId;
  const moving = hasMotion(km);
  let rom: RomData;
  if (moving) rom = computeRom(sc, km, N);
  else {
    const pose = evaluatePose(km, 0);
    rom = { points: [analyzePose(sc, km, pose, 0)], poses: [pose.pos], qs: [pose.q], allConverged: pose.converged };
  }
  const values = rom.points.map((p) => (joint ? p.joints[joint]?.externalNet ?? null : null));
  const ext = absMax(values);
  const nums = values.filter((v): v is number => v !== null);
  let dominant = '—';
  if (joint && moving) {
    const bands = muscleBands(sc, rom, joint);
    const score = new Map<string, number>();
    for (const b of bands) {
      const key = b.group?.group ?? b.action;
      score.set(key, (score.get(key) ?? 0) + (b.to - b.from + 1));
    }
    let best = 0;
    for (const [k, v] of score) if (v > best) ((best = v), (dominant = k));
  }
  const n = values.length;
  const stat: Stat = {
    values,
    isStatic: !moving,
    jointName: (joint && sc.nodes.find((x) => x.id === joint)?.name) || '—',
    maxIdx: ext?.index ?? null,
    maxVal: ext?.value ?? null,
    maxPct: ext ? (n > 1 ? (ext.index / (n - 1)) * 100 : null) : null,
    maxAngle: ext ? rom.points[ext.index].displayAngle : null,
    mean: nums.length ? nums.reduce((a, v) => a + Math.abs(v), 0) / nums.length : null,
    crossings: zeroCrossings(values).length,
    dominant,
  };
  cache.set(sc, stat);
  return stat;
}

function niceTicks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / mag;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

const W = 760;
const H = 300;
const M = { l: 64, r: 16, t: 14, b: 38 };

export function CompareDialog() {
  const project = useStore((s) => s.project);
  const compareIds = useStore((s) => s.compareIds);
  const setCompareIds = useStore((s) => s.setCompareIds);
  const fmt = useMemo(() => makeFormatter(project.units), [project.units]);
  const close = () => useStore.getState().openDialog(null);
  const scs = project.scenarios;

  // Por defecto, todos (hasta 6).
  useEffect(() => {
    const valid = compareIds.filter((id) => scs.some((s) => s.id === id));
    if (!compareIds.length) setCompareIds(scs.slice(0, MAX).map((s) => s.id));
    else if (valid.length !== compareIds.length) setCompareIds(valid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = scs.map((sc, i) => ({ sc, i })).filter(({ sc }) => compareIds.includes(sc.id));
  const rows = selected.map(({ sc, i }) => ({ sc, color: `var(--s${(i % MAX) + 1})`, stat: computeStat(sc) }));
  const toggle = (id: string, on: boolean) => {
    if (on) {
      if (compareIds.length < MAX) setCompareIds([...compareIds, id]);
    } else setCompareIds(compareIds.filter((x) => x !== id));
  };

  // Escala Y
  const all = rows.flatMap((r) => r.stat.values.filter((v): v is number => v !== null));
  let lo = Math.min(0, ...all);
  let hi = Math.max(0, ...all);
  if (hi - lo < 1e-9) ((lo = -1), (hi = 1));
  const pad = (hi - lo) * 0.06;
  lo -= lo < 0 ? pad : 0;
  hi += hi > 0 ? pad : 0;
  const ticks = niceTicks(lo, hi);
  const px = (x: number) => M.l + x * (W - M.l - M.r);
  const py = (v: number) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b);
  const xTicks = [0, 25, 50, 75, 100];

  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.min(1, Math.max(0, (x - M.l) / (W - M.l - M.r))));
  };
  const valueAt = (v: (number | null)[], x: number) => (v.length === 1 ? v[0] : v[Math.round(x * (v.length - 1))]);

  return (
    <Dialog
      title="Comparar escenarios"
      size="wide"
      onClose={close}
      footer={
        <button type="button" className="btn primary" onClick={close}>
          Cerrar
        </button>
      }
    >
      <Section title="Escenarios" aside={<small>Hasta {MAX}</small>}>
        <div className="cmp-list">
          {scs.map((sc, i) => (
            <Check
              key={sc.id}
              checked={compareIds.includes(sc.id)}
              disabled={!compareIds.includes(sc.id) && compareIds.length >= MAX}
              onChange={(v) => toggle(sc.id, v)}
              label={
                <span className="row" style={{ gap: 6 }}>
                  <span className="keyline" style={{ background: `var(--s${(i % MAX) + 1})`, width: 16 }} />
                  {sc.name}
                </span>
              }
            />
          ))}
        </div>
      </Section>

      {rows.length === 0 ? (
        <div className="msg info">Marca al menos un escenario para compararlo.</div>
      ) : (
        <Section title="Momento externo neto">
          <div className="cmp-chart" ref={wrap}>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Momento externo neto de cada escenario frente al porcentaje del recorrido" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
              {ticks.map((v) => (
                <g key={v}>
                  <line x1={M.l} x2={W - M.r} y1={py(v)} y2={py(v)} stroke="var(--grid)" strokeWidth={1} />
                  <text x={M.l - 8} y={py(v)} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--ink-3)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmt.torque(v, false)}
                  </text>
                </g>
              ))}
              {xTicks.map((p) => (
                <text key={p} x={px(p / 100)} y={H - M.b + 16} textAnchor="middle" fontSize={11} fill="var(--ink-3)">
                  {p}
                </text>
              ))}
              <text x={px(0.5)} y={H - 6} textAnchor="middle" fontSize={11.5} fill="var(--ink-2)">
                Recorrido (%)
              </text>
              <text x={M.l - 8} y={M.t - 3} textAnchor="end" fontSize={11} fill="var(--ink-2)">
                {fmt.units.torque}
              </text>
              <line x1={M.l} x2={W - M.r} y1={py(0)} y2={py(0)} stroke="var(--ink-3)" strokeWidth={1} />
              {rows.map(({ sc, color, stat }) => {
                const v = stat.values;
                if (v.length === 1) {
                  return v[0] === null ? null : <line key={sc.id} x1={px(0)} x2={px(1)} y1={py(v[0])} y2={py(v[0])} stroke={color} strokeWidth={2} strokeDasharray="6 4" />;
                }
                let d = '';
                let pen = false;
                v.forEach((y, k) => {
                  if (y === null) {
                    pen = false;
                    return;
                  }
                  d += `${pen ? 'L' : 'M'}${px(k / (v.length - 1)).toFixed(1)} ${py(y).toFixed(1)}`;
                  pen = true;
                });
                return <path key={sc.id} d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />;
              })}
              {hover !== null && (
                <>
                  <line x1={px(hover)} x2={px(hover)} y1={M.t} y2={H - M.b} stroke="var(--ink-2)" strokeWidth={1} />
                  {rows.map(({ sc, color, stat }) => {
                    const y = valueAt(stat.values, hover);
                    return y === null ? null : <circle key={sc.id} cx={px(hover)} cy={py(y)} r={3.5} fill={color} stroke="var(--panel)" strokeWidth={1.5} />;
                  })}
                </>
              )}
            </svg>
            {hover !== null && (
              <div className="cmp-tip" style={hover < 0.6 ? { left: `${(px(hover) / W) * 100 + 2}%` } : { right: `${100 - (px(hover) / W) * 100 + 2}%` }}>
                <div className="cmp-tip-head">Recorrido {fmt.num(hover * 100, 0)} %</div>
                {rows.map(({ sc, color, stat }) => {
                  const y = valueAt(stat.values, hover);
                  return (
                    <div key={sc.id} className="cmp-tip-row">
                      <span className="keyline" style={{ background: color }} />
                      <b>{y === null ? '—' : fmt.torque(y)}</b>
                      <span>{sc.name}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="cmp-legend">
            {rows.map(({ sc, color, stat }) => (
              <span key={sc.id}>
                <span className="keyline" style={{ background: color }} />
                {sc.name}
                {stat.isStatic ? ' (estático)' : ''}
              </span>
            ))}
          </div>
          <p className="note">Momento externo neto respecto a la articulación analizada de cada escenario (+ antihorario).</p>
        </Section>
      )}

      {rows.length > 0 && (
        <Section title="Resumen">
          <div className="cmp-table-wrap">
            <table className="table cmp-table">
              <thead>
                <tr>
                  <th>Escenario</th>
                  <th>Articulación</th>
                  <th className="n">|M| máximo</th>
                  <th className="n">Posición del máximo</th>
                  <th className="n">M medio (|M|)</th>
                  <th className="n">Cambios de sentido</th>
                  <th>Músculo o grupo dominante</th>
                  <th>Pose del máximo</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ sc, color, stat }) => (
                  <tr key={sc.id}>
                    <td>
                      <span className="row" style={{ gap: 6 }}>
                        <span className="keyline" style={{ background: color }} />
                        {sc.name}
                      </span>
                    </td>
                    <td>{stat.jointName}</td>
                    <td className="n">{stat.maxVal === null ? '—' : fmt.torque(Math.abs(stat.maxVal))}</td>
                    <td className="n">
                      {stat.isStatic
                        ? 'Estático'
                        : stat.maxPct === null
                          ? '—'
                          : `${fmt.num(stat.maxPct, 0)} %${stat.maxAngle !== null ? ` · ${fmt.angle(stat.maxAngle)}` : ''}`}
                    </td>
                    <td className="n">{stat.mean === null ? '—' : fmt.torque(stat.mean)}</td>
                    <td className="n">{stat.isStatic ? '—' : stat.crossings}</td>
                    <td>{stat.dominant}</td>
                    <td>
                      <ScenarioCapture sc={sc} width={160} height={100} at="max" />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          useStore.getState().setActive(sc.id);
                          close();
                        }}
                      >
                        Abrir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </Dialog>
  );
}
