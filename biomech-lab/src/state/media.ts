/**
 * Fotos y vídeos del usuario: se guardan en IndexedDB (si existe) y siempre en memoria
 * como URL de blob, de modo que funcionan aunque el almacenamiento del navegador falle.
 */
import { useEffect, useState } from 'react';
import { uid } from '../core/model';
import type { MediaRef } from '../core/model';
import { activeScenarioOf, useStore } from './store';

const DB_NAME = 'biomech-lab-media';
const STORE = 'files';
const urls = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('blocked'));
    } catch (e) {
      reject(e);
    }
  });
}

async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await openDb();
    try {
      return await new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = run(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return undefined;
  }
}

function readDimensions(file: File, url: string): Promise<{ kind: 'image' | 'video'; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('No se ha podido leer el archivo: prueba con otro formato'));
    if (file.type.startsWith('image/')) {
      const img = new Image();
      img.onload = () => (img.naturalWidth > 0 ? resolve({ kind: 'image', w: img.naturalWidth, h: img.naturalHeight }) : fail());
      img.onerror = fail;
      img.src = url;
    } else {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      v.onloadedmetadata = () => (v.videoWidth > 0 ? resolve({ kind: 'video', w: v.videoWidth, h: v.videoHeight }) : fail());
      v.onerror = fail;
      v.src = url;
    }
  });
}

/** Carga una foto o un vídeo del usuario, lo guarda en el navegador y lo coloca bajo el modelo del escenario activo. */
export async function attachMediaFile(file: File): Promise<void> {
  if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
    throw new Error('Solo se admiten fotos o vídeos');
  }
  const url = URL.createObjectURL(file);
  let dims: { kind: 'image' | 'video'; w: number; h: number };
  try {
    dims = await readDimensions(file, url);
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  const key = uid('media');
  urls.set(key, url);
  void idb('readwrite', (s) => s.put(file, key));

  const st = useStore.getState();
  const sc = activeScenarioOf(st.project);
  const oldKey = sc.media?.key;
  let cx = 0;
  let cy = 0.9;
  let modelH = 1.8;
  if (sc.nodes.length) {
    const xs = sc.nodes.map((n) => n.x);
    const ys = sc.nodes.map((n) => n.y);
    cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const h = Math.max(...ys) - Math.min(...ys);
    if (h > 0.1) modelH = h;
  }
  const mpp = (1.4 * modelH) / dims.h;
  const media: MediaRef = {
    key,
    kind: dims.kind,
    name: file.name,
    w: dims.w,
    h: dims.h,
    cx,
    cy,
    mpp,
    rot: 0,
    flipX: false,
    opacity: 0.6,
    sync: null,
    time: 0,
  };
  st.updateScenario((d) => {
    d.media = media;
  });
  if (oldKey) void removeMediaIfUnused(oldKey);
  st.toast('Foto/vídeo añadido: calibra la escala con la herramienta C');
  st.select({ kind: 'media', id: key });
}

/** URL (blob:) del archivo guardado con esa clave, o null mientras no está disponible. */
export function useMediaUrl(key: string | null | undefined): string | null {
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!key || urls.has(key)) return;
    let cancelled = false;
    (async () => {
      const blob = await idb<Blob>('readonly', (s) => s.get(key) as IDBRequest<Blob>);
      if (cancelled || !(blob instanceof Blob)) return;
      const url = urls.get(key) ?? URL.createObjectURL(blob);
      urls.set(key, url);
      setLoaded({ key, url });
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);
  if (!key) return null;
  return urls.get(key) ?? (loaded && loaded.key === key ? loaded.url : null);
}

/** Borra el archivo guardado. */
export async function removeMedia(key: string): Promise<void> {
  const url = urls.get(key);
  if (url) {
    urls.delete(key);
    // Se retrasa la revocación para no romper una vista que aún se esté desmontando.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  await idb('readwrite', (s) => s.delete(key));
}

/** Borra el archivo sólo si ningún escenario del proyecto lo sigue usando. */
export async function removeMediaIfUnused(key: string): Promise<void> {
  const used = useStore.getState().project.scenarios.some((s) => s.media?.key === key);
  if (!used) await removeMedia(key);
}
