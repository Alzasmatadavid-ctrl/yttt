import { useStore, type Tool } from '../state/store';
import { useActiveScenario } from '../state/store';
import { Icon, type IconName } from './icons';

const TOOLS: ({ tool: Tool; icon: IconName; label: string; key: string } | 'sep')[] = [
  { tool: 'select', icon: 'select', label: 'Seleccionar y mover', key: 'V' },
  { tool: 'pan', icon: 'pan', label: 'Desplazar la vista', key: 'H' },
  'sep',
  { tool: 'joint', icon: 'joint', label: 'Articulación (centro de rotación)', key: 'J' },
  { tool: 'point', icon: 'point', label: 'Punto', key: 'P' },
  { tool: 'segment', icon: 'segment', label: 'Segmento (puntos conectados)', key: 'S' },
  { tool: 'force', icon: 'force', label: 'Fuerza: arrastra desde el punto de aplicación', key: 'F' },
  'sep',
  { tool: 'angle', icon: 'angle', label: 'Medir ángulo', key: 'A' },
  { tool: 'distance', icon: 'distance', label: 'Medir distancia', key: 'D' },
  { tool: 'ref', icon: 'ref', label: 'Línea de referencia', key: 'R' },
  'sep',
  { tool: 'calibrate', icon: 'calibrate', label: 'Calibrar la foto o el vídeo', key: 'C' },
];

export function ToolRail() {
  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  const sc = useActiveScenario();
  return (
    <nav className="rail" aria-label="Herramientas">
      {TOOLS.map((t, i) =>
        t === 'sep' ? (
          <div key={i} className="rail-sep" />
        ) : (
          <button
            key={t.tool}
            type="button"
            className="icon-btn"
            aria-pressed={tool === t.tool}
            aria-label={`${t.label} (${t.key})`}
            title={`${t.label} (${t.key})`}
            disabled={t.tool === 'calibrate' && !sc.media}
            onClick={() => setTool(t.tool)}
          >
            <Icon name={t.icon} />
          </button>
        ),
      )}
    </nav>
  );
}
