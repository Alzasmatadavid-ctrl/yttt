import { Dialog } from '../ui';
import { useStore } from '../../state/store';

export function ConfirmDialog() {
  const req = useStore((s) => s.confirm);
  const askConfirm = useStore((s) => s.askConfirm);
  if (!req) return null;
  const close = () => askConfirm(null);
  return (
    <Dialog
      title={req.title}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn" onClick={close}>
            Cancelar
          </button>
          <button
            type="button"
            className={`btn ${req.danger ? 'danger' : 'primary'}`}
            onClick={() => {
              req.onConfirm();
              askConfirm(null);
            }}
          >
            {req.confirmLabel}
          </button>
        </>
      }
    >
      <p>{req.body}</p>
    </Dialog>
  );
}
