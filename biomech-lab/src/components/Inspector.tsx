import { useStore, type InspectorTab } from '../state/store';
import { AnalysisPanel } from './panels/AnalysisPanel';
import { ElementPanel } from './panels/ElementPanel';
import { ExercisePanel } from './panels/ExercisePanel';

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'analysis', label: 'Análisis' },
  { id: 'element', label: 'Elemento' },
  { id: 'exercise', label: 'Ejercicio' },
];

export function Inspector() {
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  return (
    <aside className="side" aria-label="Panel de análisis y edición">
      <div className="side-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" className="side-tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="side-body" role="tabpanel">
        {tab === 'analysis' && <AnalysisPanel />}
        {tab === 'element' && <ElementPanel />}
        {tab === 'exercise' && <ExercisePanel />}
      </div>
    </aside>
  );
}
