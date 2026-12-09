import { useState } from 'react';
import { Dialog } from '../ui';
import { useStore } from '../../state/store';

export function CopyDialog() {
  const req = useStore((s) => s.copy);
  const showCopy = useStore((s) => s.showCopy);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!req) return null;
  const close = () => showCopy(null);
  const copy = () => {
    navigator.clipboard
      .writeText(req.text)
      .then(() => setMsg({ ok: true, text: 'Contenido copiado al portapapeles.' }))
      .catch(() => setMsg({ ok: false, text: 'Selecciona el texto y cópialo con Ctrl+C' }));
  };
  return (
    <Dialog
      title={req.title}
      onClose={close}
      size="mid"
      footer={
        <>
          <button type="button" className="btn primary" onClick={copy}>
            Copiar
          </button>
          <button type="button" className="btn" onClick={close}>
            Cerrar
          </button>
        </>
      }
    >
      <p className="note">
        El navegador no permite descargar el archivo desde aquí. Copia el contenido y guárdalo como {req.filename}.
      </p>
      <textarea
        className="textarea copy-text"
        readOnly
        value={req.text}
        aria-label={`Contenido de ${req.filename}`}
        onFocus={(e) => e.currentTarget.select()}
      />
      {msg && <div className={`msg ${msg.ok ? 'info' : 'warn'}`}>{msg.text}</div>}
    </Dialog>
  );
}
