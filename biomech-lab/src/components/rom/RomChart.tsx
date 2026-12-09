/**
 * Gráfico del recorrido (ROM): una magnitud (momento, brazo, ángulo…) frente al
 * ángulo de la articulación mostrada o al % del recorrido. Un solo eje y.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Id, Scenario } from '../../core/model';
import type { RomData } from '../../core/rom';
import { useModel } from '../../state/model';
import { useStore } from '../../state/store';
import { METRIC_INFO, absMax, muscleBands, romAxis, romSeries, zeroCrossings } from '../../state/romSeries';
import type { RomAxis, RomSeries } from '../../state/romSeries';
import { qtyConv } from '../ui';

const M = { left: 52, right: 16, bottom: 36 };
const BAND_H = 12;

/** Articulación analizada (con alternativas si no hay ninguna elegida). */
export function analysedJoint(sc: Scenario): Id | null {
  return sc.analysis.jointId ?? sc.motion.displayJointId ?? sc.nodes.find((n) => n.kind === 'joint')?.id ?? null;
}

function niceStep(raw: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function niceTicks(lo: number, hi: number, count: number): { ticks: number[]; step: number } {
  if (!(hi > lo)) {
    const c = lo;
    hi = c + 1;
    lo = c - 1;
  }
  const step = niceStep((hi - lo) / Math.max(1, count));
  const ticks: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return { ticks, step };
}

const decimalsFor = (step: number) => Math.min(3, Math.max(0, -Math.floor(Math.log10(step) + 1e-9)));

/** Interpolación lineal por índice fraccionario (null si falta alguna de las dos muestras). */
function lerpAt(values: (number | null)[], idx: number): number | null {
  const i0 = Math.max(0, Math.min(values.length - 1, Math.floor(idx)));
  const i1 = Math.min(values.length - 1, i0 + 1);
  const a = values[i0];
  const b = values[i1];
  if (a === null || b === null) return null;
  const f = Math.min(1, Math.max(0, idx - i0));
  return a + (b - a) * f;
}

function useChartSetup() {
  const m = useModel();
  const metric = useStore((s) => s.romMetric);
  const { sc, rom } = m;
  const jointId = analysedJoint(sc);
  const axis = useMemo(() => (rom ? romAxis(sc, rom) : null), [sc, rom]);
  const series = useMemo(() => (rom && jointId ? romSeries(sc, rom, jointId, metric) : []), [sc, rom, jointId, metric]);
  return { ...m, metric, jointId, axis, series };
}

/** Texto de la posición x de una muestra (ángulo o % del recorrido). */
function useXLabel() {
  const { fmt } = useModel();
  return useCallback((axis: RomAxis, i: number) => (axis.kind === 'angle' ? fmt.angle(axis.x[i]) : `${Math.round(axis.x[i] * 100)} %`), [fmt]);
}

function seriesColour(sc: Scenario, s: RomSeries, metric: string): string {
  if (s.main) return 'var(--ink)';
  const list = metric === 'angle' ? sc.nodes.filter((n) => n.kind === 'joint') : sc.forces;
  const k = Math.max(0, list.findIndex((x) => x.id === s.id));
  return `var(--s${(k % 8) + 1})`;
}

function Key({ s, colour }: { s: RomSeries; colour: string }) {
  return (
    <svg width="20" height="8" aria-hidden="true">
      <line x1="1" y1="4" x2="19" y2="4" stroke={colour} strokeWidth={s.main ? 2.5 : 2} strokeLinecap="round" strokeDasharray={s.internal ? '4 3' : undefined} />
    </svg>
  );
}

export function RomChart() {
  const { sc, rom, romStale, t, fmt, metric, jointId, axis, series } = useChartSetup();
  const xLabel = useXLabel();
  const setT = useStore((s) => s.setT);
  const setPlaying = useStore((s) => s.setPlaying);
  const info = METRIC_INFO[metric];

  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((es) => {
      const r = es[0].contentRect;
      setSize((p) => (Math.abs(p.w - r.width) < 0.5 && Math.abs(p.h - r.height) < 0.5 ? p : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [hover, setHover] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);

  const u = fmt.units;
  const yc = qtyConv(info.qty, u);
  const xc = qtyConv('angle', u);

  const n = rom?.points.length ?? 0;
  const hasData = series.some((s) => s.values.some((v) => v !== null));

  // x en unidades de visualización
  const xv = useMemo(() => (axis ? axis.x.map((v) => (axis.kind === 'angle' ? xc.to(v) : v * 100)) : []), [axis, xc]);

  const { w, h } = size;
  const bandsOn = !!rom && (metric === 'external' || metric === 'internal') && !!jointId;
  const top = 10 + (bandsOn ? 14 + BAND_H + 8 : 0);
  const pw = Math.max(10, w - M.left - M.right);
  const ph = Math.max(10, h - top - M.bottom);

  const geo = useMemo(() => {
    if (!hasData || !xv.length) return null;
    let ylo = Infinity;
    let yhi = -Infinity;
    for (const s of series)
      for (const v of s.values)
        if (v !== null) {
          const d = yc.to(v);
          ylo = Math.min(ylo, d);
          yhi = Math.max(yhi, d);
        }
    if (info.qty !== 'angle') ylo = Math.min(ylo, 0);
    if (info.qty === 'torque' || info.qty === 'angle') {
      if (info.qty === 'torque') yhi = Math.max(yhi, 0);
    }
    if (!(yhi > ylo)) {
      yhi = ylo + 1;
      ylo -= 1;
    }
    const pad = (yhi - ylo) * 0.08;
    const yt = niceTicks(ylo - (ylo < 0 ? pad : 0), yhi + (yhi > 0 ? pad : 0), ph < 150 ? 3 : 5);
    const y0 = Math.min(ylo, yt.ticks[0] ?? ylo);
    const y1 = Math.max(yhi, yt.ticks[yt.ticks.length - 1] ?? yhi);
    const xlo = Math.min(...xv);
    const xhi = Math.max(...xv);
    const xt = niceTicks(xlo, xhi, w < 520 ? 4 : 8);
    return { y0, y1, yt, xlo, xhi: xhi > xlo ? xhi : xlo + 1, xt };
  }, [hasData, series, xv, yc, info.qty, ph, w]);

  if (!rom || !axis) return null;

  const X = (v: number) => (geo ? M.left + ((v - geo.xlo) / (geo.xhi - geo.xlo)) * pw : M.left);
  const Y = (d: number) => (geo ? top + (1 - (d - geo.y0) / (geo.y1 - geo.y0)) * ph : top);
  const xAtIdx = (idx: number) => {
    const v = lerpAt(xv, idx);
    return v === null ? M.left : X(v);
  };
  const curIdx = Math.min(n - 1, Math.max(0, t * (n - 1)));

  const setByEvent = (e: PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left + M.left;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(X(xv[i]) - px);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const cur = Math.round(curIdx);
    const next = Math.min(n - 1, Math.max(0, cur + dir));
    setPlaying(false);
    setT(rom.points[next].t);
  };

  // Marcas del eje principal
  const mainS = series.find((s) => s.main);
  const mx = mainS ? absMax(mainS.values) : null;
  const crossings = mainS ? zeroCrossings(mainS.values) : [];
  const fmtVal = (si: number) => (info.qty === 'torque' ? fmt.torque(si) : info.qty === 'length' ? fmt.length(si) : info.qty === 'force' ? fmt.force(si) : fmt.angle(si));
  const tickLabel = (d: number, step: number) => {
    if (info.qty === 'angle') return fmt.num(d, decimalsFor(step));
    return fmt.num(d, decimalsFor(step));
  };
  const thin = <T,>(a: T[]) => (w < 520 ? a.filter((_, i) => i % 2 === 0) : a);

  const bands = bandsOn && jointId ? muscleBands(sc, rom, jointId) : [];
  const half = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= n) return X(xv[i]);
    return (X(xv[i]) + X(xv[j])) / 2;
  };

  const tipIdx = hover;
  const tip = geo && tipIdx !== null ? tipIdx : null;
  const tipX = tip !== null ? X(xv[tip]) : 0;

  const aria = `${info.label} a lo largo del recorrido. Usa las flechas izquierda y derecha para mover la posición.`;
  const unitLabel = info.qty === 'angle' ? yc.unit : yc.unit;
  const showLegend = hasData && series.length >= 2;

  return (
    <div className="rom-chart" style={{ opacity: romStale ? 0.5 : 1 }}>
      {showLegend && (
        <ul className="rom-legend" aria-label="Leyenda">
          {series.map((s) => (
            <li key={s.id}>
              <Key s={s} colour={seriesColour(sc, s, metric)} />
              <span>{s.label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="rom-chart-box" ref={boxRef}>
        {!hasData && <p className="rom-empty">No hay datos para esta magnitud con las fuerzas incluidas.</p>}
        {hasData && geo && w > 0 && h > 0 && (
          <svg width={w} height={h} role="img" aria-label={aria} tabIndex={0} onKeyDown={onKey} className="rom-svg">
            {/* rejilla y ejes */}
            {geo.yt.ticks.map((v) => (
              <g key={`y${v}`}>
                <line x1={M.left} x2={M.left + pw} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? 'var(--line-strong)' : 'var(--grid)'} strokeWidth={1} />
                <text x={M.left - 8} y={Y(v)} dy="0.32em" textAnchor="end" className="rom-tick">
                  {tickLabel(v, geo.yt.step)}
                </text>
              </g>
            ))}
            <text x={M.left - 8} y={top - 4} textAnchor="end" className="rom-tick">
              {unitLabel}
            </text>
            {thin(geo.xt.ticks).map((v) => (
              <g key={`x${v}`}>
                <line x1={X(v)} x2={X(v)} y1={top + ph} y2={top + ph + 4} stroke="var(--line-strong)" />
                <text x={X(v)} y={top + ph + 17} textAnchor="middle" className="rom-tick">
                  {axis.kind === 'angle' ? fmt.angle(xc.from(v)) : `${fmt.num(v, 0)} %`}
                </text>
              </g>
            ))}
            <text x={M.left + pw / 2} y={h - 4} textAnchor="middle" className="rom-axis-label">
              {axis.label}
            </text>

            {/* bandas de grupo muscular */}
            {bandsOn && (
              <g>
                <text x={M.left} y={10 + 9} className="rom-band-title">
                  Grupo muscular que genera el momento interno
                </text>
                {bands.map((b) => {
                  const xa = Math.min(half(b.from, -1), half(b.to, 1));
                  const xb = Math.max(half(b.from, -1), half(b.to, 1));
                  const x0 = Math.min(xa, xb) + 1;
                  const bw = Math.abs(xb - xa) - 2;
                  if (bw <= 0) return null;
                  const name = b.group?.group ?? b.action;
                  const fits = name.length * 6.2 + 8 < bw;
                  const y = 10 + 14;
                  return (
                    <g key={`${b.from}-${b.to}`}>
                      <title>{b.group ? `${b.group.group} (${b.action})` : b.action}</title>
                      <rect x={x0} y={y} width={bw} height={BAND_H} fill="var(--panel-3)" />
                      {fits && (
                        <text x={x0 + bw / 2} y={y + BAND_H / 2} dy="0.34em" textAnchor="middle" className="rom-band-text">
                          {name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* series: primero las secundarias */}
            {[...series].sort((a, b) => Number(!!a.main) - Number(!!b.main)).map((s) => {
              const colour = seriesColour(sc, s, metric);
              let d = '';
              let pen = false;
              s.values.forEach((v, i) => {
                if (v === null) {
                  pen = false;
                  return;
                }
                d += `${pen ? 'L' : 'M'}${X(xv[i]).toFixed(1)} ${Y(yc.to(v)).toFixed(1)}`;
                pen = true;
              });
              return (
                <path
                  key={s.id}
                  d={d}
                  fill="none"
                  stroke={colour}
                  strokeWidth={s.main ? 2.5 : 2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeDasharray={s.internal ? '6 4' : undefined}
                />
              );
            })}

            {/* cambios de sentido */}
            {crossings.map((c, k) => {
              const x = xAtIdx(c);
              return (
                <g key={`z${k}`}>
                  <line x1={x} x2={x} y1={Y(0) - 5} y2={Y(0) + 5} stroke="var(--ink)" strokeWidth={1.5} />
                  {crossings.length <= 2 && (
                    <text x={x} y={Y(0) + 17} textAnchor={x > M.left + pw - 70 ? 'end' : x < M.left + 70 ? 'start' : 'middle'} className="rom-mark">
                      cambia de sentido
                    </text>
                  )}
                </g>
              );
            })}

            {/* máximo absoluto */}
            {mx && mainS && (
              <g>
                <circle cx={X(xv[mx.index])} cy={Y(yc.to(mx.value))} r={5} fill="var(--panel)" />
                <circle cx={X(xv[mx.index])} cy={Y(yc.to(mx.value))} r={4} fill="var(--ink)" />
                <text
                  x={X(xv[mx.index])}
                  y={(() => {
                    const py = Y(yc.to(mx.value));
                    const above = mx.value >= 0;
                    // Dentro del área del gráfico: si no cabe por fuera del punto, se pone del otro lado.
                    if (above && py - 10 - 12 < top) return py + 17;
                    if (!above && py + 17 > top + ph - 2) return py - 10;
                    return py + (above ? -10 : 17);
                  })()}
                  textAnchor={X(xv[mx.index]) > M.left + pw - 60 ? 'end' : X(xv[mx.index]) < M.left + 60 ? 'start' : 'middle'}
                  className="rom-mark"
                >
                  {`máx ${fmtVal(mx.value)}`}
                </text>
              </g>
            )}

            {/* posición actual */}
            <line x1={xAtIdx(curIdx)} x2={xAtIdx(curIdx)} y1={top} y2={top + ph} stroke="var(--ink-2)" strokeWidth={1} />
            {series.map((s) => {
              const v = lerpAt(s.values, curIdx);
              if (v === null) return null;
              return <circle key={s.id} cx={xAtIdx(curIdx)} cy={Y(yc.to(v))} r={3.5} fill={seriesColour(sc, s, metric)} stroke="var(--panel)" strokeWidth={1.5} />;
            })}

            {/* cursor */}
            {tip !== null && <line x1={tipX} x2={tipX} y1={top} y2={top + ph} stroke="var(--ink-3)" strokeWidth={1} strokeDasharray="2 3" />}

            {/* zona de interacción */}
            <rect
              x={M.left}
              y={top}
              width={pw}
              height={ph}
              fill="transparent"
              style={{ cursor: 'crosshair', touchAction: 'none' }}
              onPointerMove={(e) => {
                const i = setByEvent(e);
                setHover(i);
                if (drag) setT(rom.points[i].t);
              }}
              onPointerLeave={() => setHover(null)}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag(true);
                setPlaying(false);
                setT(rom.points[setByEvent(e)].t);
              }}
              onPointerUp={(e) => {
                e.currentTarget.releasePointerCapture(e.pointerId);
                setDrag(false);
              }}
              onPointerCancel={() => setDrag(false)}
            />
          </svg>
        )}
        {geo && tip !== null && (
          <RomTooltip
            sc={sc}
            rom={rom}
            axis={axis}
            series={series}
            metric={metric}
            index={tip}
            x={tipX}
            boxW={w}
            top={top}
            fmtVal={fmtVal}
            xLabel={xLabel}
            qty={info.qty}
          />
        )}
      </div>
    </div>
  );
}

function RomTooltip({
  sc,
  rom,
  axis,
  series,
  metric,
  index,
  x,
  boxW,
  top,
  fmtVal,
  xLabel,
}: {
  sc: Scenario;
  rom: RomData;
  axis: RomAxis;
  series: RomSeries[];
  metric: string;
  index: number;
  x: number;
  boxW: number;
  top: number;
  fmtVal: (si: number) => string;
  xLabel: (axis: RomAxis, i: number) => string;
  qty: string;
}) {
  const left = x > boxW / 2;
  const style = left ? { right: boxW - x + 12, top: top + 4 } : { left: x + 12, top: top + 4 };
  const pct = Math.round(rom.points[index].t * 100);
  return (
    <div className="rom-tip" style={style} role="status">
      <div className="rom-tip-x">
        {xLabel(axis, index)}
        {axis.kind === 'angle' && <span className="faint"> · {pct} %</span>}
      </div>
      {series.map((s) => {
        const v = s.values[index];
        return (
          <div className="rom-tip-row" key={s.id}>
            <Key s={s} colour={seriesColour(sc, s, metric)} />
            <b>{v === null ? '—' : fmtVal(v)}</b>
            <span>{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Estadísticas de la articulación analizada. */
export function RomStats() {
  const { sc, rom, fmt } = useModel();
  const xLabel = useXLabel();
  if (!rom) return null;
  const jointId = analysedJoint(sc);
  if (!jointId) return null;
  const axis = romAxis(sc, rom);
  const net = rom.points.map((p) => p.joints[jointId]?.externalNet ?? null);
  const nm = absMax(net);
  const forceId = sc.analysis.forceId;
  const arms = rom.points.map((p) => {
    const v = forceId ? p.joints[jointId]?.forces[forceId] : undefined;
    return v && v.valid ? v.momentArm : null;
  });
  const am = absMax(arms);
  const dj = sc.motion.displayJointId;
  const angs = dj ? rom.points.map((p) => p.joints[dj]?.anatomical ?? null).filter((v): v is number => v !== null) : [];
  const signed = (v: number) => (v > 0 ? '+' : '') + fmt.torque(v);
  const forceName = sc.forces.find((f) => f.id === forceId)?.name;
  return (
    <dl className="rom-stats">
      <div>
        <dt>Momento externo máximo</dt>
        <dd>{nm ? signed(nm.value) : '—'}</dd>
        {nm && <dd className="rom-stat-at">en {xLabel(axis, nm.index)}</dd>}
      </div>
      <div>
        <dt>Brazo de momento máximo{forceName ? ` · ${forceName}` : ''}</dt>
        <dd>{am ? fmt.length(am.value) : '—'}</dd>
        {am && <dd className="rom-stat-at">en {xLabel(axis, am.index)}</dd>}
      </div>
      <div>
        <dt>Rango articular</dt>
        <dd>{angs.length ? `${fmt.angle(Math.min(...angs), false)} a ${fmt.angle(Math.max(...angs))}` : '—'}</dd>
      </div>
      <div>
        <dt>Cambios de sentido</dt>
        <dd>{zeroCrossings(net).length}</dd>
      </div>
    </dl>
  );
}
