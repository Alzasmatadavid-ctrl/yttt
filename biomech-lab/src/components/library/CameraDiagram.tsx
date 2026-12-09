import type { AnatomicalPlane, CameraView } from '../../core/model';
import { CAMERA_INFO, PLANE_INFO } from '../../core/model';

const INK = 'var(--ink)';
const INK2 = 'var(--ink-2)';
const FILL = 'var(--panel-3)';
const TXT = { fontSize: 11, fill: INK2, fontFamily: 'inherit' } as const;

function CameraIcon({ x, y, rot }: { x: number; y: number; rot: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} stroke={INK} strokeWidth={1.5} fill={FILL}>
      <rect x={-10} y={-8} width={16} height={16} rx={3} />
      <rect x={6} y={-4.5} width={6} height={9} rx={1.5} />
    </g>
  );
}

/** Esquema de dónde colocar la cámara: vista en planta (planos sagital y frontal) o vista lateral (cenital). */
export function CameraDiagram({ camera, plane, size = 200 }: { camera: CameraView; plane: AnatomicalPlane; size?: number }) {
  const label = `Posición de la cámara: ${CAMERA_INFO[camera].label.toLowerCase()}, a 2–3 m, para el ${PLANE_INFO[plane].label.toLowerCase()}`;
  const dash = { stroke: INK2, strokeWidth: 1.2, strokeDasharray: '5 4', fill: 'none' } as const;

  if (camera === 'cenital') {
    return (
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={label} style={{ display: 'block', maxWidth: '100%' }}>
        <text x={6} y={14} {...TXT}>Vista lateral</text>
        <polygon points="100,44 78,88 122,88" fill={INK} opacity={0.08} />
        <CameraIcon x={100} y={32} rot={90} />
        <circle cx={100} cy={97} r={9} fill={FILL} stroke={INK} strokeWidth={1.5} />
        <path d="M100 106V142M100 142L91 186M100 142L109 186" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M100 114L88 132M100 114L112 132" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <line x1={30} y1={113} x2={170} y2={113} {...dash} />
        <text x={192} y={130} textAnchor="end" {...TXT}>Plano transversal</text>
        <g stroke={INK2} strokeWidth={1.2}>
          <path d="M44 48V86M40 48h8M40 86h8" fill="none" />
        </g>
        <text x={50} y={72} {...TXT}>2–3 m</text>
      </svg>
    );
  }

  // Vista en planta: el deportista mira hacia arriba (anterior = arriba).
  const C = 100;
  const D = 70;
  const dirs: Record<Exclude<CameraView, 'cenital'>, { pos: [number, number]; fwd: [number, number] }> = {
    'lateral-derecha': { pos: [C + D, C], fwd: [-1, 0] },
    'lateral-izquierda': { pos: [C - D, C], fwd: [1, 0] },
    frontal: { pos: [C, C - D], fwd: [0, 1] },
    posterior: { pos: [C, C + D], fwd: [0, -1] },
  };
  const { pos, fwd } = dirs[camera];
  const rot = (Math.atan2(fwd[1], fwd[0]) * 180) / Math.PI;
  const perp: [number, number] = [-fwd[1], fwd[0]];
  const apex: [number, number] = [pos[0] + fwd[0] * 13, pos[1] + fwd[1] * 13];
  const reach = D - 14; // hasta el borde del deportista
  const base: [number, number] = [pos[0] + fwd[0] * reach, pos[1] + fwd[1] * reach];
  const hw = 16;
  const cone = [apex, [base[0] + perp[0] * hw, base[1] + perp[1] * hw], [base[0] - perp[0] * hw, base[1] - perp[1] * hw]]
    .map((p) => `${p[0]},${p[1]}`)
    .join(' ');
  const lateral = camera === 'lateral-derecha' || camera === 'lateral-izquierda';

  // Etiqueta "Anterior"
  const ant =
    camera === 'lateral-derecha'
      ? { x: 106, y: 78, a: 'start' as const }
      : camera === 'lateral-izquierda'
        ? { x: 94, y: 78, a: 'end' as const }
        : camera === 'frontal'
          ? { x: 82, y: 76, a: 'end' as const }
          : { x: 100, y: 72, a: 'middle' as const };

  // Marca de cota (2–3 m) desplazada del eje de la cámara
  let dim: { d: string; tx: number; ty: number; a: 'start' | 'middle' | 'end' };
  if (camera === 'lateral-derecha') dim = { d: 'M138 128H162M138 124v8M162 124v8', tx: 150, ty: 146, a: 'middle' };
  else if (camera === 'lateral-izquierda') dim = { d: 'M38 128H62M38 124v8M62 124v8', tx: 50, ty: 146, a: 'middle' };
  else if (camera === 'frontal') dim = { d: 'M130 44V84M126 44h8M126 84h8', tx: 136, ty: 68, a: 'start' };
  else dim = { d: 'M130 116V156M126 116h8M126 156h8', tx: 136, ty: 140, a: 'start' };

  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={label} style={{ display: 'block', maxWidth: '100%' }}>
      <text x={6} y={14} {...TXT}>Vista en planta</text>
      <polygon points={cone} fill={INK} opacity={0.08} />
      <CameraIcon x={pos[0]} y={pos[1]} rot={rot} />
      {lateral ? (
        <>
          <line x1={C} y1={36} x2={C} y2={164} {...dash} />
          <text x={C} y={30} textAnchor="middle" {...TXT}>Plano sagital</text>
        </>
      ) : (
        <>
          <line x1={24} y1={C} x2={176} y2={C} {...dash} />
          <text x={192} y={camera === 'frontal' ? 118 : 94} textAnchor="end" {...TXT}>Plano frontal</text>
        </>
      )}
      <ellipse cx={C} cy={C} rx={34} ry={13} fill={FILL} stroke={INK} strokeWidth={1.5} />
      <circle cx={C} cy={C} r={11} fill={FILL} stroke={INK} strokeWidth={1.5} />
      <path d={`M${C - 3} ${C - 11}L${C} ${C - 16}L${C + 3} ${C - 11}`} fill="none" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <text x={ant.x} y={ant.y} textAnchor={ant.a} {...TXT}>Anterior</text>
      <path d={dim.d} fill="none" stroke={INK2} strokeWidth={1.2} />
      <text x={dim.tx} y={dim.ty} textAnchor={dim.a} {...TXT}>2–3 m</text>
    </svg>
  );
}
