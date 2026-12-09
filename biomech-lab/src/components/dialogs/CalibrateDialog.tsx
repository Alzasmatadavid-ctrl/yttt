import { useState } from 'react';
import { Dialog, NumField } from '../ui';
import { useStore } from '../../state/store';
import { makeFormatter } from '../../core/units';

/** Calibra la escala de la foto o el vídeo a partir de dos puntos de distancia conocida. */
export function CalibrateDialog() {
  const cal = useStore((s) => s.calibration);
  const units = useStore((s) => s.project.units);
  const measured = cal ? Math.hypot(cal.b[0] - cal.a[0], cal.b[1] - cal.a[1]) : 0;
  const [real, setReal] = useState<number>(measured);
  if (!cal) return null;
  const fmt = makeFormatter(units);
  const valid = real > 0 && measured > 1e-9;

  const close = () => useStore.getState().setCalibration(null);
  const apply = () => {
    if (!valid) return;
    const st = useStore.getState();
    const k = real / measured;
    const [ax, ay] = cal.a;
    st.updateScenario((d) => {
      if (!d.media) return;
      d.media.mpp *= k;
      d.media.cx = ax + (d.media.cx - ax) * k;
      d.media.cy = ay + (d.media.cy - ay) * k;
    });
    st.setCalibration(null);
    st.setTool('select');
    st.toast('Escala calibrada');
  };

  return (
    <Dialog
      title="Calibrar la escala"
      onClose={close}
      footer={
        <>
          <button type="button" className="btn" onClick={close}>
            Cancelar
          </button>
          <button type="button" className="btn primary" disabled={!valid} onClick={apply}>
            Aplicar
          </button>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <p style={{ margin: 0 }}>
          Distancia medida entre los dos puntos: <b>{fmt.length(measured)}</b>
        </p>
        <NumField label="Distancia real" kind="length" min={1e-6} value={real} onCommit={setReal} />
        {!valid && <p className="muted" style={{ margin: 0 }}>Introduce una distancia real mayor que cero.</p>}
        <p className="muted" style={{ margin: 0 }}>
          La foto o el vídeo se escala respecto al primer punto marcado.
        </p>
      </div>
    </Dialog>
  );
}
