/**
 * Dock inferior del recorrido: deslizador de posición con reproducción, selector
 * de magnitud y gráfico del ROM con sus estadísticas.
 */
import { useEffect, useRef, useState } from 'react';
import { jointConv } from '../../core/kinematics';
import { useModel } from '../../state/model';
import { useStore, type RomMetric } from '../../state/store';
import { METRIC_INFO } from '../../state/romSeries';
import { Icon } from '../icons';
import { SelectField } from '../ui';
import { RomChart, RomStats } from './RomChart';
import '../../styles/rom.css';

const METRICS: RomMetric[] = ['external', 'internal', 'arm', 'rlen', 'theta', 'force', 'angle'];
const SPEEDS = [1, 2, 3, 5, 8].map((s) => ({ value: s, label: `${s} s` }));

export function RomDock() {
  const { sc, rom, t, fmt } = useModel();
  const playing = useStore((s) => s.playing);
  const pingPong = useStore((s) => s.pingPong);
  const playSeconds = useStore((s) => s.playSeconds);
  const metric = useStore((s) => s.romMetric);
  const setT = useStore((s) => s.setT);
  const setPlaying = useStore((s) => s.setPlaying);
  const setPingPong = useStore((s) => s.setPingPong);
  const setPlaySeconds = useStore((s) => s.setPlaySeconds);
  const setRomMetric = useStore((s) => s.setRomMetric);
  const [open, setOpen] = useState(true);
  const dir = useRef(1);

  useEffect(() => {
    if (!playing || !rom) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let next = useStore.getState().t + dir.current * (dt / playSeconds);
      if (pingPong) {
        if (next >= 1) {
          next = 1;
          dir.current = -1;
        } else if (next <= 0) {
          next = 0;
          dir.current = 1;
        }
      } else {
        dir.current = 1;
        if (next > 1) next -= 1;
      }
      setT(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, pingPong, playSeconds, rom, setT]);

  // Lectura del ángulo anatómico de la articulación mostrada (interpolado entre muestras).
  let readout: string | null = null;
  const dj = sc.motion.displayJointId;
  if (dj && rom) {
    const n = rom.points.length;
    const idx = Math.min(n - 1, Math.max(0, t * (n - 1)));
    const i0 = Math.floor(idx);
    const a = rom.points[i0]?.joints[dj]?.anatomical ?? null;
    const b = rom.points[Math.min(n - 1, i0 + 1)]?.joints[dj]?.anatomical ?? null;
    if (a !== null) {
      const ang = b === null ? a : a + (b - a) * (idx - i0);
      const conv = jointConv(sc, dj);
      const name = sc.nodes.find((x) => x.id === dj)?.name ?? 'Articulación';
      readout = `${name}: ${fmt.angle(ang)} ${ang >= 0 ? conv.positiveLabel : conv.negativeLabel}`;
    }
  }

  const info = METRIC_INFO[metric];
  return (
    <div className={`rom-dock${open && rom ? ' open' : ''}`}>
      <div className="rom-row">
        <button
          type="button"
          className="icon-btn"
          aria-label={playing ? 'Pausar' : 'Reproducir el recorrido'}
          title={playing ? 'Pausar' : 'Reproducir el recorrido'}
          disabled={!rom}
          onClick={() => setPlaying(!playing)}
        >
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <span className="rom-end">{sc.motion.startLabel}</span>
        <input
          type="range"
          className="rom-slider"
          min={0}
          max={1}
          step={0.001}
          value={t}
          disabled={!rom}
          aria-label="Posición en el recorrido"
          onChange={(e) => {
            setPlaying(false);
            setT(Number(e.target.value));
          }}
        />
        <span className="rom-end">{sc.motion.endLabel}</span>
        <div className="rom-readout" aria-live="off">
          {readout && <b>{readout}</b>}
          <span>{Math.round(t * 100)} % del recorrido</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Repetir en vaivén" title="Vaivén: al llegar al extremo el recorrido invierte el sentido" aria-pressed={pingPong} onClick={() => setPingPong(!pingPong)}>
          <Icon name="loop" />
        </button>
        <div className="rom-speed" title="Duración de un recorrido">
          <SelectField value={playSeconds} options={SPEEDS.some((o) => o.value === playSeconds) ? SPEEDS : [...SPEEDS, { value: playSeconds, label: `${playSeconds} s` }]} onChange={setPlaySeconds} />
        </div>
        <button
          type="button"
          className={`icon-btn rom-toggle${open ? ' is-open' : ''}`}
          aria-label={open ? 'Ocultar el análisis del recorrido' : 'Mostrar el análisis del recorrido'}
          aria-expanded={open}
          disabled={!rom}
          onClick={() => setOpen(!open)}
        >
          <Icon name="chevron" />
        </button>
      </div>

      {!rom && (
        <p className="rom-note">
          Este escenario no tiene movimiento. Añade un driver a un segmento (panel Elemento) o abre un ejercicio de la biblioteca para analizar el recorrido.
        </p>
      )}

      {rom && open && (
        <>
          <div className="rom-chips" role="group" aria-label="Magnitud del gráfico">
            {METRICS.map((m) => (
              <button key={m} type="button" className="rom-chip" aria-pressed={m === metric} title={METRIC_INFO[m].help} onClick={() => setRomMetric(m)}>
                {METRIC_INFO[m].label.replace('Ángulos articulares', 'Ángulos')}
              </button>
            ))}
            <span className="rom-help">{info.help}</span>
          </div>
          <div className="rom-body">
            <RomChart />
            <RomStats />
          </div>
        </>
      )}
    </div>
  );
}
