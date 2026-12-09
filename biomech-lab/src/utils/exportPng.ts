/** Exporta el lienzo visible (foto/vídeo + modelo + pie con datos) como PNG a doble resolución. */
import { canvasRegistry } from '../components/canvas/registry';
import { activeScenarioOf, useStore } from '../state/store';
import { buildKinematics, buildTree, jointAngles } from '../core/kinematics';
import { analyzeJoint, resolveForces } from '../core/analysis';
import { poseAt } from '../core/rom';
import { makeFormatter } from '../core/units';
import { offerDownload, slugify } from './download';

const BG = '#1a1e23';
const SCALE = 2;
const CAPTION_H = 40;
const FONT = '"Archivo Variable", sans-serif';

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se ha podido dibujar el modelo'));
    img.src = url;
  });
}

function svgToString(svg: SVGSVGElement, w: number, h: number): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  clone.style.cssText = '';
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `text{font-family:'Archivo Variable',sans-serif}`;
  clone.insertBefore(style, clone.firstChild);
  let s = new XMLSerializer().serializeToString(clone);
  // Resuelve variables CSS por si algún atributo las usa.
  const root = getComputedStyle(document.documentElement);
  s = s.replace(/var\((--[\w-]+)\)/g, (_m, name: string) => root.getPropertyValue(name).trim() || '#e9ecef');
  return s;
}

export async function exportCanvasPng(): Promise<void> {
  const st = useStore.getState();
  try {
    const { svg, width: W, height: H } = canvasRegistry;
    if (!svg || !(W > 0) || !(H > 0)) {
      st.toast('No se puede exportar: el lienzo no está disponible', 'error');
      return;
    }
    const sc = activeScenarioOf(st.project);
    const fmt = makeFormatter(st.project.units);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round((H + CAPTION_H) * SCALE);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Sin contexto 2D');
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

    // Foto o vídeo, con la misma transformación que MediaLayer.
    const el = canvasRegistry.media;
    const view = canvasRegistry.view;
    const m = sc.media;
    if (el && view && m && st.layers.media) {
      const ready = el instanceof HTMLVideoElement ? el.readyState >= 2 : el.complete && el.naturalWidth > 0;
      if (ready) {
        const sx = (m.cx - view.cx) * view.zoom + W / 2;
        const sy = H / 2 - (m.cy - view.cy) * view.zoom;
        const k = m.mpp * view.zoom;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
        ctx.globalAlpha = m.opacity;
        ctx.translate(sx, sy);
        ctx.rotate(-m.rot);
        ctx.scale(m.flipX ? -k : k, k);
        ctx.translate(-m.w / 2, -m.h / 2);
        try {
          ctx.drawImage(el, 0, 0, m.w, m.h);
        } catch {
          /* el fotograma no se puede dibujar: se exporta sin él */
        }
        ctx.restore();
      }
    }

    // Modelo (SVG).
    const blobUrl = URL.createObjectURL(new Blob([svgToString(svg, W, H)], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = await loadImage(blobUrl);
      ctx.drawImage(img, 0, 0, W, H);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }

    // Pie con datos.
    ctx.fillStyle = '#12161a';
    ctx.fillRect(0, H, W, CAPTION_H);
    const tree = buildTree(sc);
    const km = buildKinematics(sc, tree);
    const pose = poseAt(km, null, st.t);
    const jid = sc.analysis.jointId;
    const joint = jid ? sc.nodes.find((n) => n.id === jid) : undefined;
    const parts = [sc.name];
    if (joint && jid) {
      parts.push(`Articulación: ${joint.name}`);
      const ja = analyzeJoint(sc, tree, pose.pos, resolveForces(sc, tree, pose.pos), jid);
      if (ja) parts.push(`Momento externo neto: ${fmt.torque(ja.externalNet)}`);
    }
    const dj = sc.motion.displayJointId;
    const ang = dj ? jointAngles(sc, km, pose.pos, dj).anatomical : null;
    parts.push(ang !== null ? `Posición: ${fmt.angle(ang)}` : `Posición: ${Math.round(st.t * 100)} % del recorrido`);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 14px ${FONT}`;
    ctx.textBaseline = 'middle';
    let text = parts.join('  ·  ');
    while (text.length > 4 && ctx.measureText(text).width > W - 24) text = text.slice(0, -2);
    ctx.fillText(text, 12, H + CAPTION_H / 2);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se ha podido generar la imagen');
    await offerDownload(`${slugify(sc.name, 'escenario')}.png`, blob);
  } catch (e) {
    st.toast(e instanceof Error ? e.message : 'No se ha podido exportar la imagen', 'error');
  }
}
