import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import '../styles/topbar.css';
import { Icon, type IconName } from './icons';
import { CalibrateDialog } from './dialogs/CalibrateDialog';
import { activeScenarioOf, initialProject, useStore } from '../state/store';
import { buildTemplate, templateById } from '../core/templates';
import { emptyMotion, emptyScenario } from '../core/model';
import { exportPoseCsv, exportRomCsv, loadProjectFile, saveProjectFile } from '../state/persist';
import { exportCanvasPng } from '../utils/exportPng';

interface MenuEntry {
  label: string;
  icon?: IconName;
  danger?: boolean;
  onSelect: () => void;
  sepBefore?: boolean;
}

/** Menú desplegable construido en la página: se cierra al pulsar fuera o con Escape. */
function Menu({ trigger, items, align = 'left' }: { trigger: (p: { open: boolean; toggle: () => void; ref: React.RefObject<HTMLButtonElement | null> }) => ReactNode; items: MenuEntry[]; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    wrap.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const els = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % els.length : (i - 1 + els.length) % els.length;
    els[next]?.focus();
  };
  return (
    <div className="menu-wrap" ref={wrap}>
      {trigger({ open, toggle: () => setOpen((o) => !o), ref: btn })}
      {open && (
        <div className={`menu${align === 'right' ? ' right' : ''}`} role="menu" onKeyDown={onMenuKey}>
          {items.map((it) => (
            <div key={it.label} style={{ display: 'contents' }}>
              {it.sepBefore && <div className="menu-sep" role="separator" />}
              <button
                type="button"
                role="menuitem"
                className={`menu-item${it.danger ? ' danger' : ''}`}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                {it.icon && <Icon name={it.icon} />}
                {it.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ScenarioTab({ id, name, active, canClose }: { id: string; name: string; active: boolean; canClose: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(name);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);
  const st = useStore.getState;
  const commit = () => {
    setEditing(false);
    if (text.trim() && text.trim() !== name) st().renameScenario(id, text);
  };
  const startRename = () => {
    setText(name);
    setEditing(true);
  };
  if (editing) {
    return (
      <input
        ref={input}
        className="scn-rename"
        value={text}
        aria-label="Nombre del escenario"
        autoFocus
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') setEditing(false);
        }}
      />
    );
  }
  return (
    <div
      className="scn-tab"
      role="tab"
      tabIndex={0}
      aria-selected={active}
      title={active ? 'Doble clic para cambiar el nombre' : name}
      onClick={() => st().setActive(id)}
      onDoubleClick={startRename}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          st().setActive(id);
        } else if (e.key === 'F2') startRename();
      }}
    >
      <span>{name}</span>
      {active && canClose && (
        <button
          type="button"
          className="tab-close"
          aria-label={`Eliminar el escenario «${name}»`}
          title="Eliminar el escenario"
          onClick={(e) => {
            e.stopPropagation();
            st().askConfirm({
              title: 'Eliminar el escenario',
              body: `Se eliminará «${name}» del proyecto. Podrás deshacerlo con Ctrl+Z.`,
              confirmLabel: 'Eliminar',
              danger: true,
              onConfirm: () => st().removeScenario(id),
            });
          }}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}

function resetScenario() {
  const st = useStore.getState();
  const sc = activeScenarioOf(st.project);
  st.askConfirm({
    title: 'Restablecer el escenario',
    body: sc.templateId
      ? 'Se volverá a construir el ejercicio con sus parámetros guardados y se perderán los cambios hechos a mano. Podrás deshacerlo.'
      : 'Se vaciará el escenario (nodos, fuerzas, medidas y movimiento). Podrás deshacerlo.',
    confirmLabel: 'Restablecer',
    danger: true,
    onConfirm: () => {
      const s = useStore.getState();
      const cur = activeScenarioOf(s.project);
      if (cur.templateId && templateById(cur.templateId)) {
        try {
          const fresh = buildTemplate(cur.templateId, cur.templateParams);
          s.replaceActiveScenario({ ...fresh, name: cur.name, media: cur.media });
          s.requestFit();
          return;
        } catch {
          s.toast('No se ha podido reconstruir el ejercicio', 'error');
          return;
        }
      }
      const e = emptyScenario();
      s.updateScenario((d) => {
        d.nodes = [];
        d.segments = [];
        d.forces = [];
        d.angles = [];
        d.distances = [];
        d.refs = [];
        d.rootId = null;
        d.guides = null;
        d.silhouette = null;
        d.analysis = e.analysis;
        d.motion = emptyMotion();
      });
      s.select(null);
    },
  });
}

export function TopBar() {
  const project = useStore((s) => s.project);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const sideOpen = useStore((s) => s.sideOpen);
  const calibration = useStore((s) => s.calibration);
  const fileRef = useRef<HTMLInputElement>(null);
  const st = useStore.getState;

  const addItems: MenuEntry[] = [
    { label: 'Escenario vacío', icon: 'plus', onSelect: () => st().addScenario(emptyScenario()) },
    { label: 'Duplicar el actual', icon: 'copy', onSelect: () => st().duplicateScenario(project.activeScenarioId) },
    { label: 'Desde la biblioteca', icon: 'library', onSelect: () => st().openDialog('library') },
  ];
  const fileItems: MenuEntry[] = [
    {
      label: 'Nuevo proyecto',
      icon: 'file',
      onSelect: () =>
        st().askConfirm({
          title: 'Nuevo proyecto',
          body: 'Se sustituirá el proyecto actual por uno nuevo. Podrás deshacerlo con Ctrl+Z.',
          confirmLabel: 'Crear proyecto nuevo',
          danger: true,
          onConfirm: () => {
            st().setProject(initialProject());
            st().requestFit();
          },
        }),
    },
    { label: 'Abrir proyecto…', icon: 'open', onSelect: () => fileRef.current?.click() },
    { label: 'Guardar proyecto (JSON)', icon: 'save', onSelect: () => void saveProjectFile() },
    { label: 'Exportar imagen (PNG)', icon: 'image', sepBefore: true, onSelect: () => void exportCanvasPng() },
    { label: 'Exportar datos del recorrido (CSV)', icon: 'table', onSelect: () => void exportRomCsv() },
    { label: 'Exportar análisis de la pose (CSV)', icon: 'table', onSelect: () => void exportPoseCsv() },
    { label: 'Restablecer el escenario', icon: 'reset', danger: true, sepBefore: true, onSelect: resetScenario },
  ];

  return (
    <header className="topbar">
      <div className="brand">
        <b>Laboratorio de biomecánica</b>
        <span>TEAM DAT</span>
      </div>

      <div className="scn-tabs" role="tablist" aria-label="Escenarios">
        {project.scenarios.map((s) => (
          <ScenarioTab key={s.id} id={s.id} name={s.name} active={s.id === project.activeScenarioId} canClose={project.scenarios.length > 1} />
        ))}
      </div>
      <Menu
        items={addItems}
        trigger={({ open, toggle, ref }) => (
          <button ref={ref} type="button" className="icon-btn" aria-label="Añadir escenario" title="Añadir escenario" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
            <Icon name="plus" />
          </button>
        )}
      />

      <div className="top-sep" />
      <div className="top-group">
        <button type="button" className="icon-btn" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!canUndo} onClick={() => st().undo()}>
          <Icon name="undo" />
        </button>
        <button type="button" className="icon-btn" aria-label="Rehacer" title="Rehacer (Ctrl+Mayús+Z)" disabled={!canRedo} onClick={() => st().redo()}>
          <Icon name="redo" />
        </button>
      </div>
      <div className="top-sep" />
      <div className="top-group">
        <button type="button" className="btn primary tb-btn" aria-label="Biblioteca" title="Biblioteca de ejercicios" onClick={() => st().openDialog('library')}>
          <Icon name="library" />
          <span className="tb-label">Biblioteca</span>
        </button>
        <button type="button" className="btn ghost tb-btn" aria-label="Comparar" title="Comparar escenarios" onClick={() => st().openDialog('compare')}>
          <Icon name="compare" />
          <span className="tb-label">Comparar</span>
        </button>
      </div>

      <div className="top-spacer" />

      <Menu
        align="right"
        items={fileItems}
        trigger={({ open, toggle, ref }) => (
          <button ref={ref} type="button" className="btn tb-btn" aria-label="Archivo" title="Archivo" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
            <Icon name="file" />
            <span className="tb-label">Archivo</span>
          </button>
        )}
      />
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void loadProjectFile(f);
        }}
      />
      <div className="top-sep" />
      <div className="top-group">
        <button type="button" className="icon-btn" aria-label="Calculadora 3D" title="Calculadora 3D" onClick={() => st().openDialog('calc3d')}>
          <Icon name="cube" />
        </button>
        <button type="button" className="icon-btn" aria-label="Unidades" title="Unidades" onClick={() => st().openDialog('units')}>
          <Icon name="units" />
        </button>
        <button type="button" className="icon-btn" aria-label="Ayuda" title="Ayuda" onClick={() => st().openDialog('help')}>
          <Icon name="help" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Panel lateral"
          title={sideOpen ? 'Ocultar el panel lateral' : 'Mostrar el panel lateral'}
          aria-pressed={sideOpen}
          onClick={() => st().setSideOpen(!sideOpen)}
        >
          <Icon name="sidebar" />
        </button>
      </div>

      {calibration && <CalibrateDialog key={`${calibration.a.join(',')}|${calibration.b.join(',')}`} />}
    </header>
  );
}
