/**
 * Estado global de la aplicación (zustand + immer).
 * El proyecto es inmutable: cada edición produce un objeto nuevo con
 * compartición estructural, lo que hace baratos el historial (deshacer/rehacer)
 * y la memorización de los cálculos derivados.
 */
import { create } from 'zustand';
import { produce, setAutoFreeze } from 'immer';
import type { AnatomicalPlane, Id, Project, Scenario, ViewState } from '../core/model';
import { emptyProject, normalizeScenario } from '../core/model';
import type { UnitSystem } from '../core/units';
import { buildTemplate } from '../core/templates';

setAutoFreeze(false);

export type Tool = 'select' | 'pan' | 'joint' | 'point' | 'segment' | 'force' | 'angle' | 'distance' | 'ref' | 'calibrate';
export type SelKind = 'node' | 'segment' | 'force' | 'angle' | 'distance' | 'ref' | 'constraint' | 'driver' | 'media' | 'guides';
export interface Selection {
  kind: SelKind;
  id: Id;
}
export type LayerKey =
  | 'segments'
  | 'forces'
  | 'arms'
  | 'joints'
  | 'lines'
  | 'refs'
  | 'angles'
  | 'labels'
  | 'silhouette'
  | 'planes'
  | 'grid'
  | 'rulers'
  | 'media';
export type InspectorTab = 'analysis' | 'element' | 'exercise';
export type DialogKey = 'library' | 'compare' | 'calc3d' | 'anthro' | 'units' | 'help' | null;
/** Magnitud representada en la gráfica del recorrido. */
export type RomMetric = 'external' | 'internal' | 'arm' | 'rlen' | 'theta' | 'force' | 'angle';

export interface ConfirmRequest {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}
/** Alternativa cuando el navegador no permite descargar: el texto se muestra para copiarlo. */
export interface CopyRequest {
  title: string;
  filename: string;
  text: string;
}
export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

export const DEFAULT_LAYERS: Record<LayerKey, boolean> = {
  segments: true,
  forces: true,
  arms: true,
  joints: true,
  lines: true,
  refs: true,
  angles: true,
  labels: true,
  silhouette: true,
  planes: false,
  grid: true,
  rulers: true,
  media: true,
};

const HISTORY_LIMIT = 150;

export interface StoreState {
  project: Project;
  past: Project[];
  future: Project[];
  selection: Selection | null;
  tool: Tool;
  layers: Record<LayerKey, boolean>;
  snap: boolean;
  /** Posición en el recorrido (0..1). */
  t: number;
  playing: boolean;
  /** Reproducción en bucle de ida y vuelta. */
  pingPong: boolean;
  /** Duración de un recorrido completo en la reproducción (s). */
  playSeconds: number;
  tab: InspectorTab;
  sideOpen: boolean;
  dialog: DialogKey;
  confirm: ConfirmRequest | null;
  copy: CopyRequest | null;
  toasts: Toast[];
  /** Vista (centro y zoom) de cada escenario: no forma parte del proyecto ni del historial. */
  views: Record<Id, ViewState>;
  /** Se incrementa para pedir al lienzo que encuadre el modelo. */
  fitRequest: number;
  romMetric: RomMetric;
  libraryPlane: AnatomicalPlane;
  /** Escenarios marcados para la comparación. */
  compareIds: Id[];
  /** Dos puntos marcados sobre la foto/vídeo para calibrar su escala (m, coordenadas del lienzo). */
  calibration: { a: [number, number]; b: [number, number] } | null;

  setProject: (p: Project, opts?: { history?: boolean }) => void;
  updateScenario: (recipe: (sc: Scenario) => void, opts?: { history?: boolean }) => void;
  updateProject: (recipe: (p: Project) => void, opts?: { history?: boolean }) => void;
  /** Guarda el estado actual en el historial (antes de una edición continua como un arrastre). */
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  select: (sel: Selection | null) => void;
  setTool: (tool: Tool) => void;
  toggleLayer: (k: LayerKey) => void;
  setLayer: (k: LayerKey, v: boolean) => void;
  setSnap: (v: boolean) => void;
  setT: (t: number) => void;
  setPlaying: (v: boolean) => void;
  setPingPong: (v: boolean) => void;
  setPlaySeconds: (v: number) => void;
  setTab: (tab: InspectorTab) => void;
  setSideOpen: (v: boolean) => void;
  openDialog: (d: DialogKey) => void;
  askConfirm: (req: ConfirmRequest | null) => void;
  showCopy: (req: CopyRequest | null) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
  setView: (scenarioId: Id, v: ViewState) => void;
  requestFit: () => void;
  setRomMetric: (m: RomMetric) => void;
  setLibraryPlane: (p: AnatomicalPlane) => void;
  setCompareIds: (ids: Id[]) => void;
  setCalibration: (c: { a: [number, number]; b: [number, number] } | null) => void;

  addScenario: (sc: Scenario, activate?: boolean) => void;
  replaceActiveScenario: (sc: Scenario) => void;
  setActive: (id: Id) => void;
  duplicateScenario: (id: Id) => void;
  removeScenario: (id: Id) => void;
  renameScenario: (id: Id, name: string) => void;
  setUnits: (u: UnitSystem) => void;
}

/** Proyecto inicial: un curl con mancuerna listo para analizar. */
export function initialProject(): Project {
  return emptyProject([buildTemplate('curl-mancuerna')]);
}

export function activeScenarioOf(p: Project): Scenario {
  return p.scenarios.find((s) => s.id === p.activeScenarioId) ?? p.scenarios[0];
}

/** ¿Sigue existiendo el elemento seleccionado en el escenario? */
export function selectionExists(sc: Scenario, sel: Selection | null): boolean {
  if (!sel) return false;
  switch (sel.kind) {
    case 'node':
      return sc.nodes.some((x) => x.id === sel.id);
    case 'segment':
      return sc.segments.some((x) => x.id === sel.id);
    case 'force':
      return sc.forces.some((x) => x.id === sel.id);
    case 'angle':
      return sc.angles.some((x) => x.id === sel.id);
    case 'distance':
      return sc.distances.some((x) => x.id === sel.id);
    case 'ref':
      return sc.refs.some((x) => x.id === sel.id);
    case 'constraint':
      return sc.motion.constraints.some((x) => x.id === sel.id);
    case 'driver':
      return sc.motion.drivers.some((x) => x.id === sel.id);
    case 'media':
      return !!sc.media;
    case 'guides':
      return true;
  }
}

let toastSeq = 0;

export const useStore = create<StoreState>()((set, get) => {
  const commit = (project: Project, history: boolean) =>
    set((s) => {
      if (project === s.project) return {};
      const sel = selectionExists(activeScenarioOf(project), s.selection) ? s.selection : null;
      if (!history) return { project, selection: sel };
      return { project, past: [...s.past, s.project].slice(-HISTORY_LIMIT), future: [], selection: sel };
    });

  return {
    project: initialProject(),
    past: [],
    future: [],
    selection: null,
    tool: 'select',
    layers: { ...DEFAULT_LAYERS },
    snap: false,
    t: 0.5,
    playing: false,
    pingPong: true,
    playSeconds: 3,
    tab: 'analysis',
    sideOpen: true,
    dialog: null,
    confirm: null,
    copy: null,
    toasts: [],
    views: {},
    fitRequest: 0,
    romMetric: 'external',
    libraryPlane: 'sagital',
    compareIds: [],
    calibration: null,

    setProject: (p, opts) => {
      const project: Project = { ...p, scenarios: p.scenarios.map((s) => normalizeScenario(s)) };
      if (!project.scenarios.some((s) => s.id === project.activeScenarioId)) project.activeScenarioId = project.scenarios[0].id;
      commit(project, opts?.history ?? true);
      set({ selection: null });
    },
    updateScenario: (recipe, opts) => {
      const s = get();
      const project = produce(s.project, (p) => {
        const sc = p.scenarios.find((x) => x.id === p.activeScenarioId);
        if (sc) recipe(sc);
      });
      commit(project, opts?.history ?? true);
    },
    updateProject: (recipe, opts) => {
      const project = produce(get().project, recipe);
      commit(project, opts?.history ?? true);
    },
    checkpoint: () => set((s) => ({ past: [...s.past, s.project].slice(-HISTORY_LIMIT), future: [] })),
    undo: () =>
      set((s) => {
        if (!s.past.length) return {};
        const prev = s.past[s.past.length - 1];
        return {
          project: prev,
          past: s.past.slice(0, -1),
          future: [s.project, ...s.future].slice(0, HISTORY_LIMIT),
          selection: selectionExists(activeScenarioOf(prev), s.selection) ? s.selection : null,
        };
      }),
    redo: () =>
      set((s) => {
        if (!s.future.length) return {};
        const next = s.future[0];
        return {
          project: next,
          past: [...s.past, s.project].slice(-HISTORY_LIMIT),
          future: s.future.slice(1),
          selection: selectionExists(activeScenarioOf(next), s.selection) ? s.selection : null,
        };
      }),
    select: (selection) => set((s) => ({ selection, tab: selection && s.tab === 'exercise' ? 'element' : s.tab })),
    setTool: (tool) => set({ tool }),
    toggleLayer: (k) => set((s) => ({ layers: { ...s.layers, [k]: !s.layers[k] } })),
    setLayer: (k, v) => set((s) => ({ layers: { ...s.layers, [k]: v } })),
    setSnap: (snap) => set({ snap }),
    setT: (t) => set({ t: Math.min(1, Math.max(0, t)) }),
    setPlaying: (playing) => set({ playing }),
    setPingPong: (pingPong) => set({ pingPong }),
    setPlaySeconds: (playSeconds) => set({ playSeconds: Math.min(30, Math.max(0.5, playSeconds)) }),
    setTab: (tab) => set({ tab, sideOpen: true }),
    setSideOpen: (sideOpen) => set({ sideOpen }),
    openDialog: (dialog) => set({ dialog }),
    askConfirm: (confirm) => set({ confirm }),
    showCopy: (copy) => set({ copy }),
    toast: (text, kind = 'info') => {
      const id = ++toastSeq;
      set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, kind }] }));
      setTimeout(() => get().dismissToast(id), kind === 'error' ? 6500 : 3800);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
    setView: (scenarioId, v) => set((s) => ({ views: { ...s.views, [scenarioId]: v } })),
    requestFit: () => set((s) => ({ fitRequest: s.fitRequest + 1 })),
    setRomMetric: (romMetric) => set({ romMetric }),
    setLibraryPlane: (libraryPlane) => set({ libraryPlane }),
    setCompareIds: (compareIds) => set({ compareIds }),
    setCalibration: (calibration) => set({ calibration }),

    addScenario: (sc, activate = true) => {
      get().updateProject((p) => {
        p.scenarios.push(sc);
        if (activate) p.activeScenarioId = sc.id;
      });
      if (activate) set({ selection: null, t: 0.5, playing: false });
    },
    replaceActiveScenario: (sc) => {
      get().updateProject((p) => {
        const i = p.scenarios.findIndex((x) => x.id === p.activeScenarioId);
        const keep = p.scenarios[i];
        const next = { ...sc, id: keep.id };
        p.scenarios[i] = next;
      });
      set((s) => {
        const views = { ...s.views };
        delete views[s.project.activeScenarioId];
        return { selection: null, t: 0.5, playing: false, views };
      });
    },
    setActive: (id) => {
      if (get().project.activeScenarioId === id) return;
      get().updateProject((p) => {
        p.activeScenarioId = id;
      }, { history: false });
      set({ selection: null, playing: false });
    },
    duplicateScenario: (id) => {
      const src = get().project.scenarios.find((s) => s.id === id);
      if (!src) return;
      const copy = normalizeScenario(JSON.parse(JSON.stringify(src)) as Scenario);
      copy.id = `esc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      copy.name = `${src.name} (copia)`;
      get().addScenario(copy, true);
      const v = get().views[id];
      if (v) get().setView(copy.id, { ...v });
    },
    removeScenario: (id) => {
      const p = get().project;
      if (p.scenarios.length <= 1) return;
      get().updateProject((d) => {
        const i = d.scenarios.findIndex((s) => s.id === id);
        if (i < 0) return;
        d.scenarios.splice(i, 1);
        if (d.activeScenarioId === id) d.activeScenarioId = d.scenarios[Math.max(0, i - 1)].id;
      });
      set((s) => ({ selection: null, compareIds: s.compareIds.filter((x) => x !== id) }));
    },
    renameScenario: (id, name) =>
      get().updateProject((p) => {
        const sc = p.scenarios.find((s) => s.id === id);
        if (sc) sc.name = name.trim() || sc.name;
      }),
    setUnits: (u) =>
      get().updateProject((p) => {
        p.units = { ...u };
      }),
  };
});

/** Escenario activo (selector reactivo). */
export const useActiveScenario = (): Scenario => useStore((s) => activeScenarioOf(s.project));
