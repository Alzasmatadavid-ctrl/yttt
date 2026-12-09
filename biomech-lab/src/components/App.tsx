import { useEffect } from 'react';
import { useStore, activeScenarioOf, type Tool } from '../state/store';
import { ModelProvider } from '../state/model';
import { deleteSelection } from '../state/ops';
import { usePersistence } from '../state/persist';
import { TopBar } from './TopBar';
import { ToolRail } from './ToolRail';
import { Inspector } from './Inspector';
import { Canvas } from './canvas/Canvas';
import { RomDock } from './rom/RomDock';
import { Dialogs } from './dialogs/Dialogs';
import { LibraryDialog } from './library/LibraryDialog';

const KEY_TOOLS: Record<string, Tool> = { v: 'select', h: 'pan', j: 'joint', p: 'point', s: 'segment', f: 'force', a: 'angle', d: 'distance', r: 'ref', c: 'calibrate' };

function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useStore.getState();
      if (st.dialog || st.confirm || st.copy) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        if (isTyping(e)) return;
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        if (isTyping(e)) return;
        e.preventDefault();
        st.redo();
        return;
      }
      if (isTyping(e) || mod || e.altKey) return;
      const k = e.key.toLowerCase();
      if ((e.key === 'Delete' || e.key === 'Backspace') && st.selection) {
        e.preventDefault();
        const sel = st.selection;
        st.updateScenario((sc) => deleteSelection(sc, sel));
        st.select(null);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        st.setPlaying(!st.playing);
        return;
      }
      if (e.key === '0') {
        st.requestFit();
        return;
      }
      const tool = KEY_TOOLS[k];
      if (tool && !e.shiftKey) {
        if (tool === 'calibrate' && !activeScenarioOf(st.project).media) return;
        st.setTool(tool);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  usePersistence();
  useShortcuts();
  const sideOpen = useStore((s) => s.sideOpen);
  const dialog = useStore((s) => s.dialog);
  return (
    <ModelProvider>
      <div className={`app${sideOpen ? '' : ' side-closed'}`}>
        <TopBar />
        <ToolRail />
        <main className="stage" aria-label="Lienzo del modelo">
          <Canvas />
        </main>
        <section className="dock" aria-label="Análisis del recorrido">
          <RomDock />
        </section>
        {sideOpen && <Inspector />}
      </div>
      <Dialogs />
      {dialog === 'library' && <LibraryDialog />}
    </ModelProvider>
  );
}
