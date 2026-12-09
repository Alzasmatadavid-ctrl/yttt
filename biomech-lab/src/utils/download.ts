/**
 * Entrega de archivos al usuario en un entorno restringido (artefacto con iframe aislado):
 * 1) capacidad «downloads» de la plataforma; 2) <a download>; 3) diálogo para copiar el texto.
 */
import { useStore } from '../state/store';

interface DownloadsCapability {
  save: (opts: { filename: string; data: string | Blob | ArrayBuffer }) => Promise<unknown>;
}

let capPromise: Promise<DownloadsCapability | null> | null = null;

function getCapability(): Promise<DownloadsCapability | null> {
  if (!capPromise) {
    capPromise = (async () => {
      try {
        const claude = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
        const cap = await claude?.use?.('downloads');
        return (cap as DownloadsCapability | null | undefined) ?? null;
      } catch {
        return null;
      }
    })();
  }
  return capPromise;
}

function inArtifactRuntime(): boolean {
  const claude = (window as unknown as { claude?: { use?: unknown } }).claude;
  return typeof claude?.use === 'function';
}

/** Pide la capacidad de descargas al arrancar, para que esté lista cuando el usuario exporte. */
export function warmDownloads(): void {
  void getCapability();
}

/** Nombre de archivo seguro a partir de un texto libre. */
export function slugify(text: string, fallback = 'proyecto'): string {
  const s = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return s || fallback;
}

const MIME: Record<string, string> = {
  json: 'application/json',
  csv: 'text/csv;charset=utf-8',
  png: 'image/png',
  txt: 'text/plain;charset=utf-8',
};

function mimeOf(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return MIME[ext] ?? 'application/octet-stream';
}

function anchorDownload(filename: string, data: string | Blob): boolean {
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mimeOf(filename) });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 4000);
    return true;
  } catch {
    return false;
  }
}

/** Devuelve true si el archivo se ha entregado (o el usuario lo ha rechazado a propósito no cuenta como entrega). */
export async function offerDownload(filename: string, data: string | Blob, opts?: { textFallback?: boolean }): Promise<boolean> {
  const st = useStore.getState();
  const cap = await getCapability();
  if (cap) {
    try {
      await cap.save({ filename, data });
      return true;
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'declined') return false;
      if (code === 'rate_limited') {
        st.toast('Espera un momento y vuelve a intentarlo', 'error');
        return false;
      }
      if (code === 'host_unavailable') {
        st.toast('Esta app no puede guardar archivos: abre el laboratorio en un navegador o en un ordenador', 'error');
        return false;
      }
      // otros errores: se prueba la alternativa
    }
  }
  // Dentro de un artefacto los enlaces de descarga no funcionan: se pasa directamente a la alternativa.
  if (!inArtifactRuntime() && anchorDownload(filename, data)) return true;
  if (opts?.textFallback && typeof data === 'string') {
    st.showCopy({ title: 'Copia el contenido', filename, text: data });
    return true;
  }
  st.toast('No se ha podido descargar el archivo en este entorno', 'error');
  return false;
}
