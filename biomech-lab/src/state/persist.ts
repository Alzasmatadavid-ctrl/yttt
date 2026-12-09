/** Autoguardado local, archivos de proyecto (JSON) y exportaciones CSV. */
import { useEffect } from 'react';
import type { Id, Project } from '../core/model';
import { normalizeScenario } from '../core/model';
import { DEFAULT_UNITS, angleTo, forceTo, lengthTo, makeFormatter, torqueTo } from '../core/units';
import { buildKinematics, buildTree, jointAngles } from '../core/kinematics';
import { analyzeJoint, resolveForces } from '../core/analysis';
import type { Side } from '../core/analysis';
import { computeRom, poseAt } from '../core/rom';
import { activeScenarioOf, useStore } from './store';
import { offerDownload, slugify } from '../utils/download';

const KEY = 'biomech-lab:project:v1';
const BOM = '﻿';

// ───────── validación ─────────
/** Valida y normaliza un proyecto leído de texto; devuelve el proyecto o un mensaje de error. */
function parseProject(text: string): { project: Project } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: 'El archivo no es un proyecto válido (no se puede leer)' };
  }
  const o = raw as Partial<Project> | null;
  if (!o || typeof o !== 'object' || o.format !== 'laboratorio-biomecanica' || !Array.isArray(o.scenarios) || o.scenarios.length === 0) {
    return { error: 'El archivo no es un proyecto del Laboratorio de biomecánica' };
  }
  const scenarios = o.scenarios.map((s) => normalizeScenario((s ?? {}) as Parameters<typeof normalizeScenario>[0]));
  const project: Project = {
    format: 'laboratorio-biomecanica',
    version: 1,
    name: typeof o.name === 'string' && o.name.trim() ? o.name : 'Proyecto de biomecánica',
    scenarios,
    activeScenarioId: scenarios.some((s) => s.id === o.activeScenarioId) ? (o.activeScenarioId as Id) : scenarios[0].id,
    units: { ...DEFAULT_UNITS, ...(o.units ?? {}) },
  };
  return { project };
}

// ───────── autoguardado ─────────
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Restaura el autoguardado al iniciar y guarda los cambios (con retardo). */
export function usePersistence(): void {
  useEffect(() => {
    const ls = storage();
    if (!ls) return;
    try {
      const text = ls.getItem(KEY);
      if (text) {
        const res = parseProject(text);
        if ('project' in res) {
          useStore.getState().setProject(res.project, { history: false });
          useStore.getState().toast('Se ha recuperado tu último proyecto');
        }
      }
    } catch {
      /* almacenamiento no disponible */
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = useStore.getState().project;
    const save = () => {
      try {
        ls.setItem(KEY, JSON.stringify(useStore.getState().project));
      } catch {
        /* cuota agotada o almacenamiento bloqueado */
      }
    };
    const unsub = useStore.subscribe((s) => {
      if (s.project === last) return;
      last = s.project;
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, 800);
    });
    return () => {
      unsub();
      if (timer) {
        clearTimeout(timer);
        save();
      }
    };
  }, []);
}

// ───────── archivo de proyecto ─────────
export async function saveProjectFile(): Promise<void> {
  const p = useStore.getState().project;
  await offerDownload(`${slugify(p.name)}.biomecanica.json`, JSON.stringify(p, null, 2), { textFallback: true });
}

export async function loadProjectFile(file: File): Promise<void> {
  const st = useStore.getState();
  let text: string;
  try {
    text = await file.text();
  } catch {
    st.toast('No se ha podido leer el archivo', 'error');
    return;
  }
  const res = parseProject(text);
  if ('error' in res) {
    st.toast(res.error, 'error');
    return;
  }
  st.setProject(res.project, { history: true });
  st.requestFit();
  st.toast('Proyecto abierto');
}

// ───────── CSV ─────────
function csvTools() {
  const units = useStore.getState().project.units;
  const dc = units.decimalComma;
  const sep = dc ? ';' : ',';
  const fmt = makeFormatter(units);
  const num = (v: number, d: number) => {
    if (!Number.isFinite(v)) return '';
    const s = (Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d);
    return dc ? s.replace('.', ',') : s;
  };
  const q = (v: string) => (v.includes(sep) || /["\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const angDigits = units.angle === 'deg' ? 2 : 4;
  return {
    units,
    fmt,
    sep,
    q,
    pct: (t: number) => num(t * 100, 1),
    len: (m: number) => num(lengthTo(m, units.length), fmt.lengthDigits + 1),
    force: (n: number) => num(forceTo(n, units.force), fmt.forceDigits + 1),
    torque: (nm: number) => num(torqueTo(nm, units.torque), fmt.torqueDigits + 1),
    angle: (r: number) => num(angleTo(r, units.angle), angDigits),
    angUnit: units.angle === 'deg' ? '°' : 'rad',
    join: (cells: string[]) => cells.join(sep),
  };
}

function model() {
  const st = useStore.getState();
  const sc = activeScenarioOf(st.project);
  const tree = buildTree(sc);
  const km = buildKinematics(sc, tree);
  return { st, sc, tree, km };
}

export async function exportRomCsv(): Promise<void> {
  const { st, sc, km } = model();
  const jid = sc.analysis.jointId;
  const joint = sc.nodes.find((n) => n.id === jid);
  if (!jid || !joint) {
    st.toast('Elige una articulación en el análisis para exportar el recorrido', 'error');
    return;
  }
  if (!(km.hasMotion || km.constraints.length > 0)) {
    st.toast('Este escenario no tiene recorrido que exportar', 'error');
    return;
  }
  const rom = computeRom(sc, km, 121);
  const c = csvTools();
  const forceIds: Id[] = [];
  for (const p of rom.points) {
    const jv = p.joints[jid];
    if (!jv) continue;
    for (const [fid, fv] of Object.entries(jv.forces)) if (fv.included && !forceIds.includes(fid)) forceIds.push(fid);
  }
  const dj = sc.motion.displayJointId;
  const djName = sc.nodes.find((n) => n.id === dj)?.name;
  const u = c.units;
  const head = ['% recorrido'];
  if (dj) head.push(`Ángulo de ${djName ?? 'la articulación'} (${c.angUnit})`);
  head.push(`M externo neto (${u.torque})`, `M interno necesario (${u.torque})`);
  for (const fid of forceIds) {
    const nm = sc.forces.find((f) => f.id === fid)?.name ?? fid;
    head.push(
      `${nm}: F (${u.force})`,
      `${nm}: d⊥ (${u.length})`,
      `${nm}: |r| (${u.length})`,
      `${nm}: θ r–F (${c.angUnit})`,
      `${nm}: M (${u.torque})`,
    );
  }
  const rows = [c.join(head.map(c.q))];
  for (const p of rom.points) {
    const jv = p.joints[jid];
    const cells = [c.pct(p.t)];
    if (dj) cells.push(p.displayAngle !== null ? c.angle(p.displayAngle) : '');
    cells.push(jv ? c.torque(jv.externalNet) : '', jv ? c.torque(jv.requiredInternal) : '');
    for (const fid of forceIds) {
      const fv = jv?.forces[fid];
      cells.push(fv ? c.force(fv.F) : '', fv ? c.len(fv.momentArm) : '', fv ? c.len(fv.rLen) : '', fv ? c.angle(fv.thetaRF) : '', fv ? c.torque(fv.Mz) : '');
    }
    rows.push(c.join(cells));
  }
  await offerDownload(`${slugify(sc.name, 'escenario')}-recorrido.csv`, BOM + rows.join('\r\n') + '\r\n', { textFallback: true });
}

const SIDE_LABEL: Record<Side, string> = { distal: 'Distal', proximal: 'Proximal', joint: 'En la articulación', unknown: 'Sin determinar' };

export async function exportPoseCsv(): Promise<void> {
  const { st, sc, tree, km } = model();
  const jid = sc.analysis.jointId;
  const joint = sc.nodes.find((n) => n.id === jid);
  if (!jid || !joint) {
    st.toast('Elige una articulación en el análisis para exportar la pose', 'error');
    return;
  }
  const pose = poseAt(km, null, st.t);
  const ja = analyzeJoint(sc, tree, pose.pos, resolveForces(sc, tree, pose.pos), jid);
  if (!ja) {
    st.toast('No se ha podido analizar la articulación en esta pose', 'error');
    return;
  }
  const c = csvTools();
  const u = c.units;
  const dj = sc.motion.displayJointId;
  const ang = dj ? jointAngles(sc, km, pose.pos, dj).anatomical : null;
  const head = [
    'Fuerza',
    'Tipo',
    'Lado',
    'Incluida',
    'Tendencia de giro',
    `F (${u.force})`,
    `Fx (${u.force})`,
    `Fy (${u.force})`,
    `rx (${u.length})`,
    `ry (${u.length})`,
    `|r| (${u.length})`,
    `d⊥ (${u.length})`,
    `θ r–F (${c.angUnit})`,
    `M (${u.torque})`,
    '% recorrido',
    ...(ang !== null ? [`Ángulo (${c.angUnit})`] : []),
    'M externo neto (' + u.torque + ')',
    'M interno necesario (' + u.torque + ')',
  ];
  const rows = [c.join(head.map(c.q))];
  for (const f of ja.forces) {
    const tend = f.tendency === 'positive' ? ja.conv.positiveLabel : f.tendency === 'negative' ? ja.conv.negativeLabel : 'Sin tendencia';
    rows.push(
      c.join([
        c.q(f.name),
        c.q(f.typeLabel),
        SIDE_LABEL[f.side],
        f.included ? 'sí' : 'no',
        c.q(tend),
        c.force(f.F),
        c.force(f.Fvec[0]),
        c.force(f.Fvec[1]),
        c.len(f.r[0]),
        c.len(f.r[1]),
        c.len(f.rLen),
        c.len(f.momentArm),
        c.angle(f.thetaRF),
        c.torque(f.Mz),
        c.pct(st.t),
        ...(ang !== null ? [c.angle(ang)] : []),
        c.torque(ja.externalNet),
        c.torque(ja.requiredInternal),
      ]),
    );
  }
  await offerDownload(`${slugify(sc.name, 'escenario')}-pose.csv`, BOM + rows.join('\r\n') + '\r\n', { textFallback: true });
}
